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

const HOTELS = [
  { id: "h1", name: "Palm Grove Resort", city: "GOI", pricePerNight: 7800 },
  { id: "h2", name: "Fort View Heritage", city: "GOI", pricePerNight: 12400 },
  { id: "h3", name: "Skyline Marine Drive", city: "BOM", pricePerNight: 15900 },
  { id: "h4", name: "Garden Courtyard Inn", city: "BLR", pricePerNight: 6200 },
  { id: "h5", name: "Ridge House Manali", city: "DEL", pricePerNight: 4100 },
  { id: "h-del", name: "Connaught Place Suites", city: "DEL", pricePerNight: 9200 },
];

const LISTINGS = [
  { id: "l1", title: "Kerala Backwaters Escape", type: "Package", price: 28900 },
  { id: "l2", title: "Himalayan Dawn Trek", type: "Experience", price: 6400 },
  { id: "l3", title: "Goa Culinary Trail", type: "Partner", price: 3200 },
  { id: "l4", title: "Rajasthan Fort Circuit", type: "Package", price: 42500 },
  { id: "l5", title: "Andaman Reef Snorkel", type: "Experience", price: 4800 },
  { id: "l6", title: "Mumbai Night Food Walk", type: "Partner", price: 2100 },
  // International tour packages (same ids/prices as homepage — in-app Pi checkout)
  { id: "intl-dubai", title: "Dubai", type: "Package", price: 64999 },
  { id: "intl-singapore", title: "Singapore", type: "Package", price: 74999 },
  { id: "intl-malaysia", title: "Malaysia", type: "Package", price: 54999 },
];

/** Seed bus inventory — priced per seat; checkout multiplies by passengers (guests). */
const BUSES = [
  {
    id: "b1",
    operator: "Shubham Travels",
    busNo: "ST 210",
    from: "BOM",
    to: "GOI",
    depart: "21:30",
    arrive: "06:45",
    duration: "9h 15m",
    seatsLeft: 18,
    busType: "AC Sleeper",
    price: 1299,
  },
  {
    id: "b2",
    operator: "Konkan Express",
    busNo: "KE 118",
    from: "BOM",
    to: "GOI",
    depart: "22:15",
    arrive: "07:30",
    duration: "9h 15m",
    seatsLeft: 12,
    busType: "Volvo AC Seater",
    price: 999,
  },
  {
    id: "b3",
    operator: "Deccan Rider",
    busNo: "DR 442",
    from: "BLR",
    to: "GOI",
    depart: "20:00",
    arrive: "08:20",
    duration: "12h 20m",
    seatsLeft: 22,
    busType: "AC Sleeper",
    price: 1499,
  },
  {
    id: "b4",
    operator: "Capital Link",
    busNo: "CL 901",
    from: "DEL",
    to: "BOM",
    depart: "18:45",
    arrive: "11:30",
    duration: "16h 45m",
    seatsLeft: 9,
    busType: "Volvo Multi-Axle",
    price: 2199,
  },
  {
    id: "b5",
    operator: "Garden City Coach",
    busNo: "GC 55",
    from: "BLR",
    to: "MAA",
    depart: "23:00",
    arrive: "06:10",
    duration: "7h 10m",
    seatsLeft: 26,
    busType: "AC Seater",
    price: 799,
  },
  {
    id: "b6",
    operator: "Western Star",
    busNo: "WS 330",
    from: "DEL",
    to: "GOI",
    depart: "16:30",
    arrive: "14:00",
    duration: "21h 30m",
    seatsLeft: 14,
    busType: "AC Sleeper",
    price: 2599,
  },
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

export function getBus(id) {
  return BUSES.find((b) => b.id === id) || null;
}

export function getRecharge(id) {
  return rechargeFromProductId(String(id || "").trim());
}

export function listBuses() {
  return BUSES.slice();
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

  if (kind === "bus") {
    const bus = getBus(productId);
    if (!bus) {
      const err = new Error("Unknown bus.");
      err.status = 404;
      throw err;
    }
    return withUsd({
      kind: "bus",
      productId: bus.id,
      title: `${bus.operator} ${bus.busNo}`,
      amountInr: bus.price * guests,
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
export const SAMPLE_BUSES = BUSES;
export const SAMPLE_HOTELS = HOTELS.map((h) => ({
  ...h,
  area: h.city,
  stars: 4,
  rating: 4.5,
  amenities: [],
  image: "",
  description: "Sample stay.",
}));
