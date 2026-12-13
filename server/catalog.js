/**
 * Server catalog — only source of truth for order pricing.
 * Clients send product ids + quantities; never a raw amount or π value.
 * Flow: catalog INR → USD (fixed FX) → π via GCV (USD / 314159).
 */

import { catalogInrToUsd, CATALOG_INR_PER_USD } from "./pricing.js";
import { getTboOffer, isTboProductId } from "./tboOffers.js";
import { getBus, listCatalogBuses } from "./buses.js";

/**
 * Custom Pi flight booking amounts (customer-entered fare).
 * fb-inr-{wholeRupees}  e.g. fb-inr-12500
 * fb-usd-{cents}        e.g. fb-usd-15000 → $150.00
 */
const FLIGHT_BOOK_INR = /^fb-inr-([1-9]\d*)$/;
const FLIGHT_BOOK_USD = /^fb-usd-([1-9]\d*)$/;
const FLIGHT_BOOK_MIN_INR = 500;
const FLIGHT_BOOK_MAX_INR = 500000;
const BUS_BOOK_INR = /^bus-inr-([1-9]\d*)$/;
const BUS_LIVE_ID = /^bl-(\d+)-(.+)$/;
const BUS_BOOK_MIN_INR = 100;
const BUS_BOOK_MAX_INR = 500000;
const FLIGHT_BOOK_MIN_USD_CENTS = 500; // $5.00
const FLIGHT_BOOK_MAX_USD_CENTS = 1_000_000; // $10,000.00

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
  { id: "h-bom-1", name: "Dadar Platform Inn", city: "BOM", pricePerNight: 1600 },
  { id: "h-bom-2", name: "Andheri East Lodge", city: "BOM", pricePerNight: 2650 },
  { id: "h-bom-3", name: "Colaba Transit Lodge", city: "BOM", pricePerNight: 5200 },
  { id: "h-bom-4", name: "Bandra Harbour Suites", city: "BOM", pricePerNight: 9800 },
  { id: "h3", name: "Skyline Marine Drive", city: "BOM", pricePerNight: 15900 },
  { id: "h-del-1", name: "Paharganj Backpacker", city: "DEL", pricePerNight: 1950 },
  { id: "h-del-2", name: "Karol Bagh Lodge", city: "DEL", pricePerNight: 3150 },
  { id: "h5", name: "Ridge House North", city: "DEL", pricePerNight: 4100 },
  { id: "h-del", name: "Connaught Place Suites", city: "DEL", pricePerNight: 9200 },
  { id: "h-del-5", name: "Lodhi Garden Palace", city: "DEL", pricePerNight: 16800 },
  { id: "h-blr-1", name: "Whitefield Budget Stay", city: "BLR", pricePerNight: 1600 },
  { id: "h-blr-2", name: "MG Road Transit", city: "BLR", pricePerNight: 2650 },
  { id: "h-blr-3", name: "Koramangala Workstay", city: "BLR", pricePerNight: 4100 },
  { id: "h4", name: "Garden Courtyard Inn", city: "BLR", pricePerNight: 6200 },
  { id: "h-blr-5", name: "UB City Residences", city: "BLR", pricePerNight: 14200 },
  { id: "h-goi-1", name: "Panaji Budget Rooms", city: "GOI", pricePerNight: 1600 },
  { id: "h-goi-2", name: "Calangute Beach Lodge", city: "GOI", pricePerNight: 2650 },
  { id: "h-goi-3", name: "Baga Coast Inn", city: "GOI", pricePerNight: 3900 },
  { id: "h1", name: "Palm Grove Resort", city: "GOI", pricePerNight: 7800 },
  { id: "h2", name: "Fort View Heritage", city: "GOI", pricePerNight: 12400 },
  { id: "h-maa-1", name: "Egmore Rail Inn", city: "MAA", pricePerNight: 1750 },
  { id: "h-maa-2", name: "Anna Nagar Lodge", city: "MAA", pricePerNight: 2900 },
  { id: "h-maa-3", name: "Mylapore Temple Stay", city: "MAA", pricePerNight: 4600 },
  { id: "h-maa-4", name: "T Nagar Courtyard", city: "MAA", pricePerNight: 7200 },
  { id: "h-maa-5", name: "Marina Bay Chennai", city: "MAA", pricePerNight: 13500 },
  { id: "h-ccu-1", name: "Howrah Bridge Lodge", city: "CCU", pricePerNight: 1750 },
  { id: "h-ccu-2", name: "Esplanade Guest Rooms", city: "CCU", pricePerNight: 2900 },
  { id: "h-ccu-3", name: "Salt Lake Business Inn", city: "CCU", pricePerNight: 4600 },
  { id: "h-ccu-4", name: "Park Street Residences", city: "CCU", pricePerNight: 6800 },
  { id: "h-ccu-5", name: "Hooghly Riverside", city: "CCU", pricePerNight: 11800 },
  { id: "h-hyd-1", name: "Secunderabad Budget", city: "HYD", pricePerNight: 1750 },
  { id: "h-hyd-2", name: "Gachibowli Lodge", city: "HYD", pricePerNight: 2900 },
  { id: "h-hyd-3", name: "Banjara Hills Inn", city: "HYD", pricePerNight: 4600 },
  { id: "h-hyd-4", name: "Hitech City Hub", city: "HYD", pricePerNight: 7400 },
  { id: "h-hyd-5", name: "Charminar View Palace", city: "HYD", pricePerNight: 12900 },
  { id: "h-pnq-1", name: "Deccan Budget Rooms", city: "PNQ", pricePerNight: 1400 },
  { id: "h-pnq-2", name: "Shivaji Nagar Lodge", city: "PNQ", pricePerNight: 2400 },
  { id: "h-pnq-3", name: "Viman Nagar Stay", city: "PNQ", pricePerNight: 3800 },
  { id: "h-pnq-4", name: "Koregaon Park Inn", city: "PNQ", pricePerNight: 6100 },
  { id: "h-pnq-5", name: "Hinjewadi Grand", city: "PNQ", pricePerNight: 11000 },
  { id: "h-jai-1", name: "Sindhi Camp Lodge", city: "JAI", pricePerNight: 2100 },
  { id: "h-jai-2", name: "Amer Road Guest House", city: "JAI", pricePerNight: 3400 },
  { id: "h-jai-3", name: "C-Scheme Courtyard", city: "JAI", pricePerNight: 5400 },
  { id: "h-jai-4", name: "MI Road Premier", city: "JAI", pricePerNight: 9800 },
  { id: "h-jai-5", name: "Pink City Haveli", city: "JAI", pricePerNight: 11200 },
  { id: "h-amd-1", name: "Maninagar Budget", city: "AMD", pricePerNight: 1400 },
  { id: "h-amd-2", name: "CG Road Lodge", city: "AMD", pricePerNight: 2400 },
  { id: "h-amd-3", name: "Navrangpura Inn", city: "AMD", pricePerNight: 3800 },
  { id: "h-amd-4", name: "Sabarmati Riverside", city: "AMD", pricePerNight: 5900 },
  { id: "h-amd-5", name: "SG Highway Grand", city: "AMD", pricePerNight: 11000 },
  { id: "h-cok-1", name: "Mattancherry Lodge", city: "COK", pricePerNight: 1750 },
  { id: "h-cok-2", name: "Kakkanad Stay", city: "COK", pricePerNight: 2900 },
  { id: "h-cok-3", name: "Ernakulam City Inn", city: "COK", pricePerNight: 4600 },
  { id: "h-cok-4", name: "Fort Kochi Harbour", city: "COK", pricePerNight: 6700 },
  { id: "h-cok-5", name: "Marine Drive Kochi Palace", city: "COK", pricePerNight: 13900 },
  { id: "h-ixc-1", name: "Industrial Area Lodge", city: "IXC", pricePerNight: 1950 },
  { id: "h-ixc-2", name: "Panchkula Guest House", city: "IXC", pricePerNight: 3150 },
  { id: "h-ixc-3", name: "Sector 22 Inn", city: "IXC", pricePerNight: 5000 },
  { id: "h-ixc-4", name: "Capitol Gardens Chandigarh", city: "IXC", pricePerNight: 6400 },
  { id: "h-ixc-5", name: "Sector 35 Grand", city: "IXC", pricePerNight: 15350 },
];

const LISTINGS = [
  { id: "l1", title: "Kerala Backwaters Escape", type: "Package", price: 28900 },
  { id: "l2", title: "Himalayan Dawn Trek", type: "Experience", price: 6400 },
  { id: "l3", title: "Goa Culinary Trail", type: "Partner", price: 3200 },
  { id: "l4", title: "Rajasthan Fort Circuit", type: "Package", price: 42500 },
  { id: "l5", title: "Andaman Reef Snorkel", type: "Experience", price: 4800 },
  { id: "l6", title: "Mumbai Night Food Walk", type: "Partner", price: 2100 },
];

/** Custom prepaid recharge: rc-{airtel|jio|vi|bsnl}-{whole rupees}. Amount is the id, bounded here. */
const RECHARGE_ID = /^rc-(airtel|jio|vi|bsnl)-([1-9]\d*)$/;
/** DTH: rc-dth-{tataplay|airteldth|dishtv|d2h|sundirect}-{whole rupees}. */
const DTH_RECHARGE_ID =
  /^rc-dth-(tataplay|airteldth|dishtv|d2h|sundirect)-([1-9]\d*)$/;
const RECHARGE_MIN_INR = 10;
const RECHARGE_MAX_INR = 10000;
const DTH_RECHARGE_MAX_INR = 50000;

function rechargeFromProductId(productId) {
  const dth = DTH_RECHARGE_ID.exec(productId);
  if (dth) {
    const amount = Number(dth[2]);
    if (!Number.isInteger(amount) || amount < RECHARGE_MIN_INR || amount > DTH_RECHARGE_MAX_INR) {
      return null;
    }
    const operator =
      dth[1] === "tataplay"
        ? "Tata Play"
        : dth[1] === "airteldth"
          ? "Airtel Digital TV"
          : dth[1] === "dishtv"
            ? "Dish TV"
            : dth[1] === "d2h"
              ? "d2h"
              : "Sun Direct";
    return { id: productId, operator, amount, serviceType: "dth" };
  }
  const match = RECHARGE_ID.exec(productId);
  if (!match) return null;
  const amount = Number(match[2]);
  if (!Number.isInteger(amount) || amount < RECHARGE_MIN_INR || amount > RECHARGE_MAX_INR) {
    return null;
  }
  const operator =
    match[1] === "airtel"
      ? "Airtel"
      : match[1] === "jio"
        ? "Jio"
        : match[1] === "bsnl"
          ? "BSNL"
          : "Vi (Vodafone)";
  return { id: productId, operator, amount, serviceType: "mobile" };
}

export function getFlight(id) {
  return FLIGHTS.find((f) => f.id === id) || null;
}

export function getHotel(id) {
  return HOTELS.find((h) => h.id === id) || null;
}

export { getBus, listCatalogBuses };

export function getListing(id) {
  return LISTINGS.find((l) => l.id === id) || null;
}

export function getRecharge(id) {
  return rechargeFromProductId(String(id || "").trim());
}

export function busBookingFromProductId(productId) {
  const id = String(productId || "").trim();
  const inrMatch = BUS_BOOK_INR.exec(id);
  if (inrMatch) {
    const amountInr = Number(inrMatch[1]);
    if (
      !Number.isInteger(amountInr) ||
      amountInr < BUS_BOOK_MIN_INR ||
      amountInr > BUS_BOOK_MAX_INR
    ) {
      return null;
    }
    return { id, amountInr, pricedTotal: true };
  }
  const liveMatch = BUS_LIVE_ID.exec(id);
  if (liveMatch) {
    const perPax = Number(liveMatch[1]);
    if (!Number.isInteger(perPax) || perPax < BUS_BOOK_MIN_INR || perPax > BUS_BOOK_MAX_INR) {
      return null;
    }
    return { id, amountInr: perPax, pricedTotal: false };
  }
  return null;
}

export function flightBookingFromProductId(productId) {
  const id = String(productId || "").trim();
  const inrMatch = FLIGHT_BOOK_INR.exec(id);
  if (inrMatch) {
    const amountInr = Number(inrMatch[1]);
    if (
      !Number.isInteger(amountInr) ||
      amountInr < FLIGHT_BOOK_MIN_INR ||
      amountInr > FLIGHT_BOOK_MAX_INR
    ) {
      return null;
    }
    return {
      id,
      currency: "INR",
      amountInr,
      amountUsd: catalogInrToUsd(amountInr),
    };
  }
  const usdMatch = FLIGHT_BOOK_USD.exec(id);
  if (usdMatch) {
    const cents = Number(usdMatch[1]);
    if (
      !Number.isInteger(cents) ||
      cents < FLIGHT_BOOK_MIN_USD_CENTS ||
      cents > FLIGHT_BOOK_MAX_USD_CENTS
    ) {
      return null;
    }
    const amountUsd = Math.round(cents) / 100;
    return {
      id,
      currency: "USD",
      amountInr: Math.round(amountUsd * CATALOG_INR_PER_USD),
      amountUsd,
    };
  }
  return null;
}

function withUsd(row) {
  const preset = Number(row.amountUsd);
  const amountUsd =
    Number.isFinite(preset) && preset > 0
      ? Math.round(preset * 100) / 100
      : catalogInrToUsd(row.amountInr);
  return { ...row, amountUsd };
}

/**
 * @param {{ kind: string, productId: string, guests?: number, nights?: number }} input
 */
export async function priceFromCatalog(input) {
  const kind = String(input.kind || "").trim().toLowerCase();
  const productId = String(input.productId || input.id || "").trim();
  const guests = Math.min(6, Math.max(1, Number(input.guests) || 1));
  const nights = Math.min(14, Math.max(1, Number(input.nights) || 1));

  if (!productId) {
    const err = new Error("Missing product id.");
    err.status = 400;
    throw err;
  }

  // TBO live offers — amount already includes server markup; do not trust client.
  if (isTboProductId(productId)) {
    const offer = await getTboOffer(productId);
    if (!offer || offer.kind !== kind) {
      const err = new Error("TBO offer expired or unknown. Search again.");
      err.status = 404;
      throw err;
    }
    return withUsd({
      kind: offer.kind,
      productId: offer.productId,
      title: offer.title,
      amountInr: offer.amountInr,
      guests: offer.guests || guests,
      nights: offer.nights || nights,
      tboOfferId: offer.id,
    });
  }

  if (kind === "flight") {
    const custom = flightBookingFromProductId(productId);
    if (custom) {
      const label =
        custom.currency === "USD"
          ? `Flight booking · $${custom.amountUsd.toFixed(2)}`
          : `Flight booking · ₹${custom.amountInr}`;
      return withUsd({
        kind: "flight",
        productId: custom.id,
        title: label,
        amountInr: custom.amountInr,
        amountUsd: custom.amountUsd,
        guests,
        nights: 1,
      });
    }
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

  if (kind === "bus") {
    const custom = busBookingFromProductId(productId);
    if (custom) {
      const pax = Math.min(6, Math.max(1, Number(guests) || 1));
      const amountInr = custom.pricedTotal ? custom.amountInr : custom.amountInr * pax;
      return withUsd({
        kind: "bus",
        productId: custom.id,
        title: "Bus booking",
        amountInr,
        guests: pax,
        nights: 1,
      });
    }
    const bus = getBus(productId);
    if (!bus) {
      const err = new Error("Unknown bus.");
      err.status = 404;
      throw err;
    }
    const pax = Math.min(6, Math.max(1, Number(guests) || 1));
    return withUsd({
      kind: "bus",
      productId: bus.id,
      title: `${bus.operator} ${bus.busNo}`,
      amountInr: bus.price * pax,
      guests: pax,
      nights: 1,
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
    if (!RECHARGE_ID.test(productId) && !DTH_RECHARGE_ID.test(productId)) {
      const err = new Error("Unknown recharge.");
      err.status = 404;
      throw err;
    }
    const plan = getRecharge(productId);
    if (!plan) {
      const max = DTH_RECHARGE_ID.test(productId) ? DTH_RECHARGE_MAX_INR : RECHARGE_MAX_INR;
      const err = new Error(`Enter a recharge amount from ₹${RECHARGE_MIN_INR} to ₹${max}.`);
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
