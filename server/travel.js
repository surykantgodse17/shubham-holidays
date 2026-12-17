/**
 * Travel search — TBO (when TBO_* env set) → else Amadeus flights / India hotel sample.
 * Still behind browser-session, same-origin, and rate-limit guards on /api/*.
 */

import { SAMPLE_FLIGHT, getHotel } from "./catalog.js";
import { customerHotelMessage, fetchLiveHotelAnchor } from "./pay2allHotels.js";
import { pay2allConfigured } from "./pay2all.js";
import {
  mapTboFlightResult,
  mapTboHotelResult,
  tboConfigured,
  tboHotelMarkupInr,
  tboSearchFlights,
  tboSearchHotels,
} from "./tbo.js";
import { saveTboOffer } from "./tboOffers.js";

const AMADEUS_HOST = String(process.env.AMADEUS_HOST || "https://test.api.amadeus.com").replace(
  /\/$/,
  "",
);
const INR_PER_USD = 83;
const HOTEL_LIVE_RATE_MARKUP_INR = 1000;

const AIRLINES = {
  "6E": "IndiGo",
  AI: "Air India",
  UK: "Vistara",
  QP: "Akasa Air",
  SG: "SpiceJet",
  EK: "Emirates",
  SQ: "Singapore Airlines",
  TG: "Thai Airways",
  BA: "British Airways",
  LH: "Lufthansa",
  AF: "Air France",
  QR: "Qatar Airways",
  EY: "Etihad",
  MH: "Malaysia Airlines",
  CX: "Cathay Pacific",
  JL: "Japan Airlines",
  AA: "American Airlines",
  UA: "United",
  DL: "Delta",
  QF: "Qantas",
  UL: "SriLankan",
  WY: "Oman Air",
};

let cachedToken = null;
let cachedTokenExpires = 0;

function hasAmadeus() {
  return Boolean(process.env.AMADEUS_CLIENT_ID?.trim() && process.env.AMADEUS_CLIENT_SECRET?.trim());
}

function defaultDate(daysAhead = 14) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

function toInr(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  const cur = String(currency || "USD").toUpperCase();
  if (cur === "INR") return Math.round(n);
  if (cur === "EUR") return Math.round(n * 90);
  return Math.round(n * INR_PER_USD);
}

function parseIsoTime(iso) {
  if (!iso) return "--:--";
  const m = String(iso).match(/T(\d{2}:\d{2})/);
  return m ? m[1] : "--:--";
}

function formatDuration(isoDuration) {
  if (!isoDuration) return "";
  const h = isoDuration.match(/(\d+)H/);
  const m = isoDuration.match(/(\d+)M/);
  const hours = h ? Number(h[1]) : 0;
  const mins = m ? Number(m[1]) : 0;
  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  if (mins) return `${mins}m`;
  return isoDuration;
}

function formatBags(bags) {
  if (!bags) return null;
  if (typeof bags.weight === "number") {
    const unit = bags.weightUnit || "KG";
    return `${bags.weight} ${String(unit).toLowerCase()} checked baggage`;
  }
  if (typeof bags.quantity === "number") {
    if (bags.quantity <= 0) return "No checked baggage";
    return `${bags.quantity} checked bag${bags.quantity === 1 ? "" : "s"}`;
  }
  return null;
}

async function getAmadeusToken() {
  const now = Date.now();
  if (cachedToken && now < cachedTokenExpires - 30_000) return cachedToken;

  const id = process.env.AMADEUS_CLIENT_ID.trim();
  const secret = process.env.AMADEUS_CLIENT_SECRET.trim();
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: id,
    client_secret: secret,
  });

  const res = await fetch(`${AMADEUS_HOST}/v1/security/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Amadeus auth failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  cachedToken = data.access_token;
  cachedTokenExpires = Date.now() + Number(data.expires_in || 1799) * 1000;
  return cachedToken;
}

async function amadeusGet(pathname, query) {
  const token = await getAmadeusToken();
  const url = new URL(`${AMADEUS_HOST}${pathname}`);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Amadeus ${pathname} failed (${res.status}): ${text.slice(0, 240)}`);
  }
  return res.json();
}

function mapFlightOffer(offer, index) {
  const itinerary = offer.itineraries?.[0];
  const segments = itinerary?.segments || [];
  const first = segments[0];
  const last = segments[segments.length - 1];
  const carrier = first?.carrierCode || "XX";
  const number = first?.number || String(index + 1);
  const traveler = offer.travelerPricings?.[0];
  const fareDetails = traveler?.fareDetailsBySegment || [];
  const fare = offer.price?.grandTotal ?? traveler?.price?.total;
  const currency = offer.price?.currency || traveler?.price?.currency || "USD";
  const cabinRaw = fareDetails[0]?.cabin;
  const cabin =
    cabinRaw === "BUSINESS"
      ? "Business"
      : cabinRaw === "PREMIUM_ECONOMY"
        ? "Premium Economy"
        : "Economy";
  const checked =
    formatBags(fareDetails[0]?.includedCheckedBags) ||
    (cabin === "Business" ? "30 kg checked baggage" : "15 kg checked baggage");

  return {
    id: offer.id || `live-f-${index}`,
    airline: AIRLINES[carrier] || carrier,
    flightNo: `${carrier} ${number}`,
    from: first?.departure?.iataCode || "",
    to: last?.arrival?.iataCode || "",
    depart: parseIsoTime(first?.departure?.at),
    arrive: parseIsoTime(last?.arrival?.at),
    duration: formatDuration(itinerary?.duration),
    stops: Math.max(0, segments.length - 1),
    price: toInr(fare, currency),
    cabin,
    baggage: {
      cabin: "7 kg cabin bag",
      checked,
    },
    segments: segments.map((seg) => ({
      from: seg.departure?.iataCode || "",
      to: seg.arrival?.iataCode || "",
      depart: parseIsoTime(seg.departure?.at),
      arrive: parseIsoTime(seg.arrival?.at),
      flightNo: `${seg.carrierCode || carrier} ${seg.number || ""}`.trim(),
      duration: formatDuration(seg.duration),
    })),
  };
}

const SAMPLE_HOTEL_ROWS = [
  {
    id: "h-bom-1",
    name: "Dadar Platform Inn",
    city: "BOM",
    area: "Dadar",
    stars: 1,
    pricePerNight: 1600,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Mumbai stays in Dadar.",
  },
  {
    id: "h-bom-2",
    name: "Andheri East Lodge",
    city: "BOM",
    area: "Andheri East",
    stars: 2,
    pricePerNight: 2650,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Simple Mumbai guest house in Andheri East with friendly front desk.",
  },
  {
    id: "h-bom-3",
    name: "Colaba Transit Lodge",
    city: "BOM",
    area: "Colaba",
    stars: 3,
    pricePerNight: 5200,
    rating: 4.1,
    amenities: ["Breakfast", "City walks"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Walkable Colaba base near the Gateway and ferry piers.",
  },
  {
    id: "h-bom-4",
    name: "Bandra Harbour Suites",
    city: "BOM",
    area: "Bandra West",
    stars: 4,
    pricePerNight: 9800,
    rating: 4.5,
    amenities: ["Rooftop", "Breakfast", "Workspace"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Contemporary Bandra suites with sea breeze terraces and late checkout.",
  },
  {
    id: "h3",
    name: "Skyline Marine Drive",
    city: "BOM",
    area: "Marine Drive",
    stars: 5,
    pricePerNight: 15900,
    rating: 4.7,
    amenities: ["Sea view", "Gym", "Club lounge", "Airport transfer"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Floor-to-ceiling Queen’s Necklace views and a calm club floor for business travelers.",
  },
  {
    id: "h-del-1",
    name: "Paharganj Backpacker",
    city: "DEL",
    area: "Paharganj",
    stars: 1,
    pricePerNight: 1950,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short New Delhi stays in Paharganj.",
  },
  {
    id: "h-del-2",
    name: "Karol Bagh Lodge",
    city: "DEL",
    area: "Karol Bagh",
    stars: 2,
    pricePerNight: 3150,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Simple New Delhi guest house in Karol Bagh with friendly front desk.",
  },
  {
    id: "h5",
    name: "Ridge House North",
    city: "DEL",
    area: "Aerocity",
    stars: 3,
    pricePerNight: 4100,
    rating: 4.4,
    amenities: ["Airport shuttle", "Cafe"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Practical Aerocity base before early Himalayan or Punjab connections.",
  },
  {
    id: "h-del",
    name: "Connaught Place Suites",
    city: "DEL",
    area: "Connaught Place",
    stars: 4,
    pricePerNight: 9200,
    rating: 4.4,
    amenities: ["Breakfast", "Airport transfer"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Central Delhi suites steps from the inner circle colonnades.",
  },
  {
    id: "h-del-5",
    name: "Lodhi Garden Palace",
    city: "DEL",
    area: "Lodhi Road",
    stars: 5,
    pricePerNight: 16800,
    rating: 4.9,
    amenities: ["Heritage gardens", "Spa", "Fine dining"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Quiet luxury beside Lodhi Gardens with butler service.",
  },
  {
    id: "h-blr-1",
    name: "Whitefield Budget Stay",
    city: "BLR",
    area: "Whitefield",
    stars: 1,
    pricePerNight: 1600,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Bengaluru stays in Whitefield.",
  },
  {
    id: "h-blr-2",
    name: "MG Road Transit",
    city: "BLR",
    area: "MG Road",
    stars: 2,
    pricePerNight: 2650,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Simple Bengaluru guest house in MG Road with friendly front desk.",
  },
  {
    id: "h-blr-3",
    name: "Koramangala Workstay",
    city: "BLR",
    area: "Koramangala",
    stars: 3,
    pricePerNight: 4100,
    rating: 4.3,
    amenities: ["Workspace", "Cafe"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Startup-friendly rooms near 80 Feet Road cafes.",
  },
  {
    id: "h4",
    name: "Garden Courtyard Inn",
    city: "BLR",
    area: "Indiranagar",
    stars: 4,
    pricePerNight: 6200,
    rating: 4.5,
    amenities: ["Garden", "Cafe", "Workspace", "Parking"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Leafy Indiranagar stay with espresso bar, quiet work nooks, and late checkout options.",
  },
  {
    id: "h-blr-5",
    name: "UB City Residences",
    city: "BLR",
    area: "Vittal Mallya Road",
    stars: 5,
    pricePerNight: 14200,
    rating: 4.8,
    amenities: ["Spa", "Club lounge", "Pool"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Polished CBD residences above the shopping galleries.",
  },
  {
    id: "h-goi-1",
    name: "Panaji Budget Rooms",
    city: "GOI",
    area: "Panaji",
    stars: 1,
    pricePerNight: 1600,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Goa stays in Panaji.",
  },
  {
    id: "h-goi-2",
    name: "Calangute Beach Lodge",
    city: "GOI",
    area: "Calangute",
    stars: 2,
    pricePerNight: 2650,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Simple Goa guest house in Calangute with friendly front desk.",
  },
  {
    id: "h-goi-3",
    name: "Baga Coast Inn",
    city: "GOI",
    area: "Baga",
    stars: 3,
    pricePerNight: 3900,
    rating: 4.2,
    amenities: ["Pool", "Cafe"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Simple Baga stay close to the beach shacks and nightlife strip.",
  },
  {
    id: "h1",
    name: "Palm Grove Resort",
    city: "GOI",
    area: "Candolim",
    stars: 4,
    pricePerNight: 7800,
    rating: 4.6,
    amenities: ["Pool", "Beach access", "Breakfast", "Spa"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Breezy rooms steps from Candolim beach, with a quiet pool courtyard and Goan seafood evenings.",
  },
  {
    id: "h2",
    name: "Fort View Heritage",
    city: "GOI",
    area: "Old Goa",
    stars: 5,
    pricePerNight: 12400,
    rating: 4.8,
    amenities: ["Heritage wing", "Pool", "Fine dining", "Transfer"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Restored Indo-Portuguese mansion with courtyard suites and curated local experiences.",
  },
  {
    id: "h-maa-1",
    name: "Egmore Rail Inn",
    city: "MAA",
    area: "Egmore",
    stars: 1,
    pricePerNight: 1750,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Chennai stays in Egmore.",
  },
  {
    id: "h-maa-2",
    name: "Anna Nagar Lodge",
    city: "MAA",
    area: "Anna Nagar",
    stars: 2,
    pricePerNight: 2900,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Simple Chennai guest house in Anna Nagar with friendly front desk.",
  },
  {
    id: "h-maa-3",
    name: "Mylapore Temple Stay",
    city: "MAA",
    area: "Mylapore",
    stars: 3,
    pricePerNight: 4600,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Chennai rooms near Mylapore.",
  },
  {
    id: "h-maa-4",
    name: "T Nagar Courtyard",
    city: "MAA",
    area: "T Nagar",
    stars: 4,
    pricePerNight: 7200,
    rating: 4.4,
    amenities: ["Breakfast", "Parking"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Shopping-district courtyard hotel with easy metro access.",
  },
  {
    id: "h-maa-5",
    name: "Marina Bay Chennai",
    city: "MAA",
    area: "Marina Beach",
    stars: 5,
    pricePerNight: 13500,
    rating: 4.7,
    amenities: ["Sea view", "Pool", "Spa"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Oceanfront Chennai stay facing the Marina promenade.",
  },
  {
    id: "h-ccu-1",
    name: "Howrah Bridge Lodge",
    city: "CCU",
    area: "Howrah",
    stars: 1,
    pricePerNight: 1750,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Kolkata stays in Howrah.",
  },
  {
    id: "h-ccu-2",
    name: "Esplanade Guest Rooms",
    city: "CCU",
    area: "Esplanade",
    stars: 2,
    pricePerNight: 2900,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Simple Kolkata guest house in Esplanade with friendly front desk.",
  },
  {
    id: "h-ccu-3",
    name: "Salt Lake Business Inn",
    city: "CCU",
    area: "Salt Lake",
    stars: 3,
    pricePerNight: 4600,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Kolkata rooms near Salt Lake.",
  },
  {
    id: "h-ccu-4",
    name: "Park Street Residences",
    city: "CCU",
    area: "Park Street",
    stars: 4,
    pricePerNight: 6800,
    rating: 4.5,
    amenities: ["Cafe", "City tours"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Colonial-tinged rooms above Kolkata’s cafe strip.",
  },
  {
    id: "h-ccu-5",
    name: "Hooghly Riverside",
    city: "CCU",
    area: "Strand Road",
    stars: 5,
    pricePerNight: 11800,
    rating: 4.6,
    amenities: ["River view", "Fine dining", "Spa"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Riverside suites watching ferry lights on the Hooghly.",
  },
  {
    id: "h-hyd-1",
    name: "Secunderabad Budget",
    city: "HYD",
    area: "Secunderabad",
    stars: 1,
    pricePerNight: 1750,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Hyderabad stays in Secunderabad.",
  },
  {
    id: "h-hyd-2",
    name: "Gachibowli Lodge",
    city: "HYD",
    area: "Gachibowli",
    stars: 2,
    pricePerNight: 2900,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Simple Hyderabad guest house in Gachibowli with friendly front desk.",
  },
  {
    id: "h-hyd-3",
    name: "Banjara Hills Inn",
    city: "HYD",
    area: "Banjara Hills",
    stars: 3,
    pricePerNight: 4600,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Hyderabad rooms near Banjara Hills.",
  },
  {
    id: "h-hyd-4",
    name: "Hitech City Hub",
    city: "HYD",
    area: "Hitech City",
    stars: 4,
    pricePerNight: 7400,
    rating: 4.5,
    amenities: ["Workspace", "Pool", "Breakfast"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Tech-corridor hotel with late kitchens and meeting rooms.",
  },
  {
    id: "h-hyd-5",
    name: "Charminar View Palace",
    city: "HYD",
    area: "Old City",
    stars: 5,
    pricePerNight: 12900,
    rating: 4.7,
    amenities: ["Heritage", "Spa", "Transfer"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Heritage-inspired palace stay near the Old City landmarks.",
  },
  {
    id: "h-pnq-1",
    name: "Deccan Budget Rooms",
    city: "PNQ",
    area: "Deccan",
    stars: 1,
    pricePerNight: 1400,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Pune stays in Deccan.",
  },
  {
    id: "h-pnq-2",
    name: "Shivaji Nagar Lodge",
    city: "PNQ",
    area: "Shivaji Nagar",
    stars: 2,
    pricePerNight: 2400,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Simple Pune guest house in Shivaji Nagar with friendly front desk.",
  },
  {
    id: "h-pnq-3",
    name: "Viman Nagar Stay",
    city: "PNQ",
    area: "Viman Nagar",
    stars: 3,
    pricePerNight: 3800,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Pune rooms near Viman Nagar.",
  },
  {
    id: "h-pnq-4",
    name: "Koregaon Park Inn",
    city: "PNQ",
    area: "Koregaon Park",
    stars: 4,
    pricePerNight: 6100,
    rating: 4.4,
    amenities: ["Garden", "Cafe", "Parking"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Leafy KP stay close to cafes and the German Bakery lane.",
  },
  {
    id: "h-pnq-5",
    name: "Hinjewadi Grand",
    city: "PNQ",
    area: "Hinjewadi",
    stars: 5,
    pricePerNight: 11000,
    rating: 4.8,
    amenities: ["Spa", "Club lounge", "Fine dining"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Flagship luxury Pune stay in Hinjewadi with spa and club privileges.",
  },
  {
    id: "h-jai-1",
    name: "Sindhi Camp Lodge",
    city: "JAI",
    area: "Sindhi Camp",
    stars: 1,
    pricePerNight: 2100,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Jaipur stays in Sindhi Camp.",
  },
  {
    id: "h-jai-2",
    name: "Amer Road Guest House",
    city: "JAI",
    area: "Amer Road",
    stars: 2,
    pricePerNight: 3400,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Simple Jaipur guest house in Amer Road with friendly front desk.",
  },
  {
    id: "h-jai-3",
    name: "C-Scheme Courtyard",
    city: "JAI",
    area: "C-Scheme",
    stars: 3,
    pricePerNight: 5400,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Jaipur rooms near C-Scheme.",
  },
  {
    id: "h-jai-4",
    name: "MI Road Premier",
    city: "JAI",
    area: "MI Road",
    stars: 4,
    pricePerNight: 9800,
    rating: 4.4,
    amenities: ["Pool", "Breakfast", "Parking"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Well-appointed Jaipur stay in MI Road with reliable service.",
  },
  {
    id: "h-jai-5",
    name: "Pink City Haveli",
    city: "JAI",
    area: "Bani Park",
    stars: 5,
    pricePerNight: 11200,
    rating: 4.8,
    amenities: ["Heritage", "Pool", "Cultural shows"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Haveli courtyards and Rajasthani thalis a short drive from the City Palace.",
  },
  {
    id: "h-amd-1",
    name: "Maninagar Budget",
    city: "AMD",
    area: "Maninagar",
    stars: 1,
    pricePerNight: 1400,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Ahmedabad stays in Maninagar.",
  },
  {
    id: "h-amd-2",
    name: "CG Road Lodge",
    city: "AMD",
    area: "CG Road",
    stars: 2,
    pricePerNight: 2400,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Simple Ahmedabad guest house in CG Road with friendly front desk.",
  },
  {
    id: "h-amd-3",
    name: "Navrangpura Inn",
    city: "AMD",
    area: "Navrangpura",
    stars: 3,
    pricePerNight: 3800,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Ahmedabad rooms near Navrangpura.",
  },
  {
    id: "h-amd-4",
    name: "Sabarmati Riverside",
    city: "AMD",
    area: "Ashram Road",
    stars: 4,
    pricePerNight: 5900,
    rating: 4.3,
    amenities: ["Riverfront", "Breakfast"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Calm Ashram Road hotel near the Sabarmati riverfront walk.",
  },
  {
    id: "h-amd-5",
    name: "SG Highway Grand",
    city: "AMD",
    area: "SG Highway",
    stars: 5,
    pricePerNight: 11000,
    rating: 4.8,
    amenities: ["Spa", "Club lounge", "Fine dining"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Flagship luxury Ahmedabad stay in SG Highway with spa and club privileges.",
  },
  {
    id: "h-cok-1",
    name: "Mattancherry Lodge",
    city: "COK",
    area: "Mattancherry",
    stars: 1,
    pricePerNight: 1750,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Kochi stays in Mattancherry.",
  },
  {
    id: "h-cok-2",
    name: "Kakkanad Stay",
    city: "COK",
    area: "Kakkanad",
    stars: 2,
    pricePerNight: 2900,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Simple Kochi guest house in Kakkanad with friendly front desk.",
  },
  {
    id: "h-cok-3",
    name: "Ernakulam City Inn",
    city: "COK",
    area: "Ernakulam",
    stars: 3,
    pricePerNight: 4600,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Kochi rooms near Ernakulam.",
  },
  {
    id: "h-cok-4",
    name: "Fort Kochi Harbour",
    city: "COK",
    area: "Fort Kochi",
    stars: 4,
    pricePerNight: 6700,
    rating: 4.6,
    amenities: ["Harbour view", "Cafe", "Boat transfer"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Harbour-facing rooms among Chinese fishing nets and spice warehouses.",
  },
  {
    id: "h-cok-5",
    name: "Marine Drive Kochi Palace",
    city: "COK",
    area: "Marine Drive",
    stars: 5,
    pricePerNight: 13900,
    rating: 4.8,
    amenities: ["Spa", "Club lounge", "Fine dining"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Flagship luxury Kochi stay in Marine Drive with spa and club privileges.",
  },
  {
    id: "h-ixc-1",
    name: "Industrial Area Lodge",
    city: "IXC",
    area: "Industrial Area",
    stars: 1,
    pricePerNight: 1950,
    rating: 3.8,
    amenities: ["Wi-Fi", "Fan"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Clean budget rooms for short Chandigarh stays in Industrial Area.",
  },
  {
    id: "h-ixc-2",
    name: "Panchkula Guest House",
    city: "IXC",
    area: "Panchkula",
    stars: 2,
    pricePerNight: 3150,
    rating: 3.9,
    amenities: ["Wi-Fi", "Breakfast"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Simple Chandigarh guest house in Panchkula with friendly front desk.",
  },
  {
    id: "h-ixc-3",
    name: "Sector 22 Inn",
    city: "IXC",
    area: "Sector 22",
    stars: 3,
    pricePerNight: 5000,
    rating: 4.2,
    amenities: ["Breakfast", "Cafe"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Comfortable mid-range Chandigarh rooms near Sector 22.",
  },
  {
    id: "h-ixc-4",
    name: "Capitol Gardens Chandigarh",
    city: "IXC",
    area: "Sector 17",
    stars: 4,
    pricePerNight: 6400,
    rating: 4.4,
    amenities: ["Garden", "Breakfast", "Parking"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Planned-city calm near Sector 17 plaza and the Capitol Complex.",
  },
  {
    id: "h-ixc-5",
    name: "Sector 35 Grand",
    city: "IXC",
    area: "Sector 35",
    stars: 5,
    pricePerNight: 15350,
    rating: 4.8,
    amenities: ["Spa", "Club lounge", "Fine dining"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Flagship luxury Chandigarh stay in Sector 35 with spa and club privileges.",
  },
];

/** Flight airports (India + international). Hotels use India-only set below. */
const ALLOWED_AIRPORTS = new Set([
  "DEL",
  "BOM",
  "BLR",
  "GOI",
  "MAA",
  "CCU",
  "HYD",
  "PNQ",
  "COK",
  "AMD",
  "JAI",
  "LKO",
  "DXB",
  "AUH",
  "DOH",
  "SIN",
  "KUL",
  "BKK",
  "HKG",
  "NRT",
  "LHR",
  "LON",
  "CDG",
  "FRA",
  "JFK",
  "SFO",
  "SYD",
  "MLE",
  "CMB",
  "KTM",
]);
const INDIA_HOTEL_CITIES = new Set([
  "DEL",
  "BOM",
  "BLR",
  "GOI",
  "MAA",
  "CCU",
  "HYD",
  "PNQ",
  "JAI",
  "AMD",
  "COK",
  "IXC",
]);

export function normalizeAirport(code, fallback) {
  const c = String(code || fallback).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
  return ALLOWED_AIRPORTS.has(c) ? c : fallback;
}

export function normalizeIndiaHotelCity(code, fallback = "BOM") {
  const c = String(code || fallback).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
  return INDIA_HOTEL_CITIES.has(c) ? c : fallback;
}

function withHotelMarkup(hotels) {
  return hotels.map((h) => ({
    ...h,
    pricePerNight: Math.max(0, Math.round(Number(h.pricePerNight) || 0) + HOTEL_LIVE_RATE_MARKUP_INR),
  }));
}

function sampleHotelRowsForCity(code) {
  const hotels = SAMPLE_HOTEL_ROWS.filter((h) => h.city === code);
  const priced = hotels.length
    ? hotels
    : SAMPLE_HOTEL_ROWS.filter((h) => h.city === "BOM").slice(0, 2).map((h) => ({ ...h, city: code }));
  return priced.map((h) => ({ ...h }));
}

/**
 * Pin the 4-star sample stay to the live package nightly rate and keep the
 * other star tiers in the same proportion. Markup is added once, as on sample search.
 */
function withLiveAnchorRates(hotels, nightlyInr) {
  const anchor =
    hotels.find((h) => h.stars === 4) || hotels[Math.floor(hotels.length / 2)] || hotels[0];
  const base = Math.max(1, Math.round(Number(anchor?.pricePerNight) || 1));
  const live = Math.max(1, Math.round(Number(nightlyInr) || 0));
  return hotels.map((h) => {
    const raw = Math.max(1, Math.round(Number(h.pricePerNight) || 0));
    const scaled = Math.max(1, Math.round((live * raw) / base));
    return {
      ...h,
      pricePerNight: scaled + HOTEL_LIVE_RATE_MARKUP_INR,
    };
  });
}

function sampleHotelPayload(code) {
  const priced = sampleHotelRowsForCity(code);
  for (const h of priced) {
    if (!getHotel(h.id)) {
      /* catalog is source of truth for checkout; search can show extras */
    }
  }
  return {
    source: "sample",
    message:
      "India hotel sample data. Live rates (when enabled) include operator markup; prices shown in ₹, π, and $.",
    piRate: "1 Pi = $314159",
    hotels: withHotelMarkup(priced),
    markupInr: HOTEL_LIVE_RATE_MARKUP_INR,
  };
}

function publicHotelRow(hotel) {
  if (!hotel || typeof hotel !== "object") return hotel;
  const next = { ...hotel };
  delete next.provider;
  delete next.pay2all;
  delete next.wallet_balance;
  delete next.walletBalance;
  for (const key of ["name", "area", "description", "image", "id"]) {
    if (typeof next[key] === "string" && /pay2all|pay\s*2\s*all/i.test(next[key])) {
      next[key] = key === "name" ? "Hotel" : key === "id" ? "hotel" : "";
    }
  }
  return next;
}

function presentHotelSearch(result) {
  const source =
    result?.source === "live" || result?.source === "error" ? result.source : "sample";
  const { provider: _provider, pay2all: _pay2all, ...rest } = result || {};
  return {
    ...rest,
    source,
    message: customerHotelMessage(rest.message, source),
    piRate: "1 Pi = $314159",
    hotels: Array.isArray(rest.hotels) ? rest.hotels.map(publicHotelRow) : [],
  };
}

function sampleFlightRow() {
  return {
    id: SAMPLE_FLIGHT.id,
    airline: SAMPLE_FLIGHT.airline,
    flightNo: SAMPLE_FLIGHT.flightNo,
    from: SAMPLE_FLIGHT.from,
    to: SAMPLE_FLIGHT.to,
    depart: "06:40",
    arrive: "09:05",
    duration: "2h 25m",
    stops: 0,
    price: SAMPLE_FLIGHT.price,
    cabin: SAMPLE_FLIGHT.cabin,
    baggage: {
      cabin: "7 kg cabin bag",
      checked: "15 kg checked baggage",
    },
    segments: [
      {
        from: SAMPLE_FLIGHT.from,
        to: SAMPLE_FLIGHT.to,
        depart: "06:40",
        arrive: "09:05",
        flightNo: SAMPLE_FLIGHT.flightNo,
        duration: "2h 25m",
      },
    ],
  };
}

export function travelSearchMode() {
  if (tboConfigured()) return "tbo";
  if (hasAmadeus()) return "amadeus";
  return "sample";
}

export async function searchFlights({ from, to, date, adults }) {
  const origin = normalizeAirport(from, "DEL");
  const dest = normalizeAirport(to, "GOI");
  const departDate = date || defaultDate(14);
  const pax = Math.min(6, Math.max(1, Number(adults) || 1));

  if (tboConfigured()) {
    try {
      const { traceId, results } = await tboSearchFlights({
        from: origin,
        to: dest,
        date: departDate,
        adults: pax,
      });
      const flights = [];
      for (let i = 0; i < Math.min(results.length, 20); i += 1) {
        const mapped = mapTboFlightResult(results[i], i, {
          from: origin,
          to: dest,
          adults: pax,
          traceId,
        });
        if (!(mapped.amountInr > 0)) continue;
        const offer = await saveTboOffer({
          kind: "flight",
          title: `${mapped.ui.airline} ${mapped.ui.flightNo}`,
          subtitle: `${mapped.ui.from} → ${mapped.ui.to}`,
          amountInr: mapped.amountInr,
          netInr: mapped.netInr,
          markupInr: mapped.markupInr,
          guests: pax,
          nights: 1,
          payload: mapped.payload,
        });
        flights.push({ ...mapped.ui, id: offer.productId, price: mapped.amountInr });
      }
      return {
        source: "live",
        message: "Live results from TBO flight search (INR + admin markup).",
        piRate: "1 Pi = $314159",
        provider: "tbo",
        flights,
      };
    } catch (err) {
      return {
        source: "error",
        message: err instanceof Error ? err.message : "TBO flight search failed.",
        piRate: "1 Pi = $314159",
        provider: "tbo",
        flights: [],
      };
    }
  }

  if (!hasAmadeus()) {
    const flights = origin === SAMPLE_FLIGHT.from && dest === SAMPLE_FLIGHT.to ? [sampleFlightRow()] : [];
    return {
      source: "sample",
      message:
        "Live flight search needs TBO_* or AMADEUS_CLIENT_ID/SECRET. Showing sample data until those are set.",
      piRate: "1 Pi = $314159",
      flights,
    };
  }

  const data = await amadeusGet("/v2/shopping/flight-offers", {
    originLocationCode: origin,
    destinationLocationCode: dest,
    departureDate: departDate,
    adults: pax,
    currencyCode: "INR",
    max: 20,
  });

  const flights = (data.data || [])
    .map(mapFlightOffer)
    .filter((f) => f.from && f.to && f.price > 0);

  return {
    source: "live",
    message: "Live results from Amadeus Flight Offers Search.",
    piRate: "1 Pi = $314159",
    flights,
  };
}

async function resolveHotelSearch({ city, checkin, nights, adults, children, fetchImpl }) {
  const code = normalizeIndiaHotelCity(city, "BOM");
  const stayNights = Math.min(14, Math.max(1, Number(nights) || 3));

  if (pay2allConfigured()) {
    const anchor = await fetchLiveHotelAnchor({
      city: code,
      nights: stayNights,
      fetchImpl,
    });
    if (anchor?.nightlyInr > 0) {
      return {
        source: "live",
        message: "Live hotel rates · Pi Payment Only",
        piRate: "1 Pi = $314159",
        hotels: withLiveAnchorRates(sampleHotelRowsForCity(code), anchor.nightlyInr),
        markupInr: HOTEL_LIVE_RATE_MARKUP_INR,
      };
    }
    return sampleHotelPayload(code);
  }

  if (tboConfigured()) {
    try {
      const searched = await tboSearchHotels({
        city: code,
        checkin: checkin || defaultDate(7),
        nights,
        adults,
        children,
      });
      const hotels = [];
      for (let i = 0; i < Math.min(searched.hotels.length, 25); i += 1) {
        const mapped = mapTboHotelResult(searched.hotels[i], i, {
          city: code,
          nights: searched.nights,
          adults: searched.adults,
          children: searched.children,
          checkIn: searched.checkIn,
          checkOut: searched.checkOut,
        });
        if (!(mapped.amountInr > 0) || !mapped.payload.bookingCode) continue;
        const offer = await saveTboOffer({
          kind: "hotel",
          title: mapped.ui.name,
          subtitle: `${mapped.ui.area} · ${searched.nights} night(s)`,
          amountInr: mapped.amountInr,
          netInr: mapped.netInr,
          markupInr: mapped.markupInr,
          guests: searched.adults,
          nights: searched.nights,
          payload: mapped.payload,
        });
        hotels.push({
          ...mapped.ui,
          id: offer.productId,
          pricePerNight: mapped.ui.pricePerNight,
          totalInr: mapped.amountInr,
        });
      }
      return {
        source: "live",
        message: "Live hotel rates · Pi Payment Only",
        piRate: "1 Pi = $314159",
        provider: "tbo",
        hotels,
        markupInr: tboHotelMarkupInr(),
      };
    } catch {
      return {
        source: "error",
        message: "Hotel search is temporarily unavailable.",
        piRate: "1 Pi = $314159",
        hotels: [],
        markupInr: tboHotelMarkupInr(),
      };
    }
  }

  return sampleHotelPayload(code);
}

export async function searchHotels({
  city,
  checkin,
  nights,
  adults,
  children,
  fetchImpl,
} = {}) {
  const raw = await resolveHotelSearch({ city, checkin, nights, adults, children, fetchImpl });
  return presentHotelSearch(raw);
}
