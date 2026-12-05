/**
 * Server catalog — only source of truth for order pricing.
 * Clients send product ids + quantities; never a raw amount or π value.
 * Flow: catalog INR → USD (fixed FX) → π via GCV (USD / 314159).
 */

import { catalogInrToUsd } from "./pricing.js";

const FLIGHTS = [
  {
    id: "f1",
    airline: "IndiGo",
    flightNo: "6E 2145",
    from: "DEL",
    to: "GOI",
    price: 4890,
    cabin: "Economy",
  },
];

/** Catalog INR is base rate; search UI adds ₹1000 display markup separately. */
const HOTELS = [
  { id: "h1", name: "Palm Grove Resort", city: "GOI", pricePerNight: 7800 },
  { id: "h2", name: "Fort View Heritage", city: "GOI", pricePerNight: 12400 },
  { id: "h-goi-3", name: "Baga Coast Inn", city: "GOI", pricePerNight: 3900 },
  { id: "h3", name: "Skyline Marine Drive", city: "BOM", pricePerNight: 15900 },
  { id: "h-bom-4", name: "Bandra Harbour Suites", city: "BOM", pricePerNight: 9800 },
  { id: "h-bom-3", name: "Colaba Transit Lodge", city: "BOM", pricePerNight: 5200 },
  { id: "h4", name: "Garden Courtyard Inn", city: "BLR", pricePerNight: 6200 },
  { id: "h-blr-5", name: "UB City Residences", city: "BLR", pricePerNight: 14200 },
  { id: "h-blr-3", name: "Koramangala Workstay", city: "BLR", pricePerNight: 4100 },
  { id: "h5", name: "Ridge House North", city: "DEL", pricePerNight: 4100 },
  { id: "h-del", name: "Connaught Place Suites", city: "DEL", pricePerNight: 9200 },
  { id: "h-del-5", name: "Lodhi Garden Palace", city: "DEL", pricePerNight: 16800 },
  { id: "h-maa-5", name: "Marina Bay Chennai", city: "MAA", pricePerNight: 13500 },
  { id: "h-maa-4", name: "T Nagar Courtyard", city: "MAA", pricePerNight: 7200 },
  { id: "h-ccu-4", name: "Park Street Residences", city: "CCU", pricePerNight: 6800 },
  { id: "h-ccu-5", name: "Hooghly Riverside", city: "CCU", pricePerNight: 11800 },
  { id: "h-hyd-4", name: "Hitech City Hub", city: "HYD", pricePerNight: 7400 },
  { id: "h-hyd-5", name: "Charminar View Palace", city: "HYD", pricePerNight: 12900 },
  { id: "h-pnq-4", name: "Koregaon Park Inn", city: "PNQ", pricePerNight: 6100 },
  { id: "h-jai-5", name: "Pink City Haveli", city: "JAI", pricePerNight: 11200 },
  { id: "h-amd-4", name: "Sabarmati Riverside", city: "AMD", pricePerNight: 5900 },
  { id: "h-cok-4", name: "Fort Kochi Harbour", city: "COK", pricePerNight: 6700 },
  { id: "h-ixc-4", name: "Capitol Gardens Chandigarh", city: "IXC", pricePerNight: 6400 },
];

const LISTINGS = [
  { id: "l1", title: "Kerala Backwaters Escape", type: "Package", price: 28900 },
  { id: "l2", title: "Himalayan Dawn Trek", type: "Experience", price: 6400 },
  { id: "l3", title: "Goa Culinary Trail", type: "Partner", price: 3200 },
  { id: "l4", title: "Rajasthan Fort Circuit", type: "Package", price: 42500 },
  { id: "l5", title: "Andaman Reef Snorkel", type: "Experience", price: 4800 },
  { id: "l6", title: "Mumbai Night Food Walk", type: "Partner", price: 2100 },
];

/** Custom prepaid recharge: rc-{airtel|jio|vi}-{whole rupees}. Amount is the id, bounded here. */
const RECHARGE_ID = /^rc-(airtel|jio|vi)-([1-9]\d*)$/;
const RECHARGE_MIN_INR = 10;
const RECHARGE_MAX_INR = 10000;

function rechargeFromProductId(productId) {
  const match = RECHARGE_ID.exec(productId);
  if (!match) return null;
  const amount = Number(match[2]);
  if (!Number.isInteger(amount) || amount < RECHARGE_MIN_INR || amount > RECHARGE_MAX_INR) {
    return null;
  }
  const operator =
    match[1] === "airtel" ? "Airtel" : match[1] === "jio" ? "Jio" : "Vi (Vodafone)";
  return { id: productId, operator, amount };
}

export function getFlight(id) {
  return FLIGHTS.find((f) => f.id === id) || null;
}

export function getHotel(id) {
  return HOTELS.find((h) => h.id === id) || null;
}

export function getListing(id) {
  return LISTINGS.find((l) => l.id === id) || null;
}

export function getRecharge(id) {
  return rechargeFromProductId(String(id || "").trim());
}

function withUsd(row) {
  const amountUsd = catalogInrToUsd(row.amountInr);
  return { ...row, amountUsd };
}

/**
 * @param {{ kind: string, productId: string, guests?: number, nights?: number }} input
 */
export function priceFromCatalog(input) {
  const kind = String(input.kind || "").trim().toLowerCase();
  const productId = String(input.productId || input.id || "").trim();
  const guests = Math.min(6, Math.max(1, Number(input.guests) || 1));
  const nights = Math.min(14, Math.max(1, Number(input.nights) || 1));

  if (!productId) {
    const err = new Error("Missing product id.");
    err.status = 400;
    throw err;
  }

  if (kind === "flight") {
    const flight = getFlight(productId);
    if (!flight) {
      const err = new Error("Unknown flight.");
      err.status = 404;
      throw err;
    }
    return withUsd({
      kind: "flight",
      productId: flight.id,
      title: `${flight.airline} ${flight.flightNo}`,
      amountInr: flight.price * guests,
      guests,
      nights: 1,
    });
  }

  if (kind === "hotel") {
    const hotel = getHotel(productId);
    if (!hotel) {
      const err = new Error("Unknown hotel.");
      err.status = 404;
      throw err;
    }
    return withUsd({
      kind: "hotel",
      productId: hotel.id,
      title: hotel.name,
      amountInr: hotel.pricePerNight * nights,
      guests,
      nights,
    });
  }

  if (kind === "listing") {
    const listing = getListing(productId);
    if (!listing) {
      const err = new Error("Unknown listing.");
      err.status = 404;
      throw err;
    }
    const amountInr =
      listing.type === "Package" ? listing.price : listing.price * guests;
    return withUsd({
      kind: "listing",
      productId: listing.id,
      title: listing.title,
      amountInr,
      guests,
      nights: 1,
    });
  }

  if (kind === "recharge") {
    if (!RECHARGE_ID.test(productId)) {
      const err = new Error("Unknown recharge.");
      err.status = 404;
      throw err;
    }
    const plan = getRecharge(productId);
    if (!plan) {
      const err = new Error(
        `Enter a recharge amount from ₹${RECHARGE_MIN_INR} to ₹${RECHARGE_MAX_INR}.`,
      );
      err.status = 400;
      throw err;
    }
    return withUsd({
      kind: "recharge",
      productId: plan.id,
      title: `${plan.operator} prepaid · ₹${plan.amount}`,
      amountInr: plan.amount,
      guests: 1,
      nights: 1,
    });
  }

  const err = new Error("Unknown product kind.");
  err.status = 400;
  throw err;
}

export const SAMPLE_FLIGHT = FLIGHTS[0];
export const SAMPLE_HOTELS = HOTELS.map((h) => ({
  ...h,
  area: h.city,
  stars: 4,
  rating: 4.5,
  amenities: [],
  image: "",
  description: "Sample stay.",
}));
