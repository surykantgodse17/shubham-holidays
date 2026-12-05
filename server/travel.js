/**
 * Travel search — sample data only on public routes.
 * Live Amadeus calls are disabled on this public app.
 * Hotel rates include a ₹1000 operator markup before they are returned for display.
 */

import { SAMPLE_FLIGHT, getHotel } from "./catalog.js";

const HOTEL_LIVE_RATE_MARKUP_INR = 1000;

const SAMPLE_HOTEL_ROWS = [
  {
    id: "h1",
    name: "Palm Grove Resort",
    city: "GOI",
    area: "Candolim",
    stars: 4,
    pricePerNight: 7800,
    rating: 4.6,
    amenities: ["Pool", "Beach access", "Breakfast"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Sample stay near Candolim.",
  },
  {
    id: "h2",
    name: "Fort View Heritage",
    city: "GOI",
    area: "Old Goa",
    stars: 5,
    pricePerNight: 12400,
    rating: 4.8,
    amenities: ["Heritage wing", "Pool", "Fine dining"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Sample heritage stay in Old Goa.",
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
    description: "Sample Baga stay.",
  },
  {
    id: "h3",
    name: "Skyline Marine Drive",
    city: "BOM",
    area: "Marine Drive",
    stars: 5,
    pricePerNight: 15900,
    rating: 4.7,
    amenities: ["Sea view", "Gym", "Club lounge"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Sample Mumbai stay.",
  },
  {
    id: "h-bom-4",
    name: "Bandra Harbour Suites",
    city: "BOM",
    area: "Bandra West",
    stars: 4,
    pricePerNight: 9800,
    rating: 4.5,
    amenities: ["Rooftop", "Breakfast"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Sample Bandra stay.",
  },
  {
    id: "h-bom-3",
    name: "Colaba Transit Lodge",
    city: "BOM",
    area: "Colaba",
    stars: 3,
    pricePerNight: 5200,
    rating: 4.1,
    amenities: ["Breakfast"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Sample Colaba stay.",
  },
  {
    id: "h4",
    name: "Garden Courtyard Inn",
    city: "BLR",
    area: "Indiranagar",
    stars: 4,
    pricePerNight: 6200,
    rating: 4.5,
    amenities: ["Garden", "Cafe", "Workspace"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Sample Bengaluru stay.",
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
    description: "Sample Bengaluru luxury stay.",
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
    description: "Sample Koramangala stay.",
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
    description: "Sample Delhi stay.",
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
    description: "Sample Aerocity stay.",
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
    description: "Sample Lodhi Road stay.",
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
    description: "Sample Chennai stay.",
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
    description: "Sample T Nagar stay.",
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
    description: "Sample Kolkata stay.",
  },
  {
    id: "h-ccu-5",
    name: "Hooghly Riverside",
    city: "CCU",
    area: "Strand Road",
    stars: 5,
    pricePerNight: 11800,
    rating: 4.6,
    amenities: ["River view", "Fine dining"],
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80",
    description: "Sample Hooghly stay.",
  },
  {
    id: "h-hyd-4",
    name: "Hitech City Hub",
    city: "HYD",
    area: "Hitech City",
    stars: 4,
    pricePerNight: 7400,
    rating: 4.5,
    amenities: ["Workspace", "Pool"],
    image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
    description: "Sample Hyderabad stay.",
  },
  {
    id: "h-hyd-5",
    name: "Charminar View Palace",
    city: "HYD",
    area: "Old City",
    stars: 5,
    pricePerNight: 12900,
    rating: 4.7,
    amenities: ["Heritage", "Spa"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Sample Old City Hyderabad stay.",
  },
  {
    id: "h-pnq-4",
    name: "Koregaon Park Inn",
    city: "PNQ",
    area: "Koregaon Park",
    stars: 4,
    pricePerNight: 6100,
    rating: 4.4,
    amenities: ["Garden", "Cafe"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Sample Pune stay.",
  },
  {
    id: "h-jai-5",
    name: "Pink City Haveli",
    city: "JAI",
    area: "Bani Park",
    stars: 5,
    pricePerNight: 11200,
    rating: 4.8,
    amenities: ["Heritage", "Pool"],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
    description: "Sample Jaipur stay.",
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
    description: "Sample Ahmedabad stay.",
  },
  {
    id: "h-cok-4",
    name: "Fort Kochi Harbour",
    city: "COK",
    area: "Fort Kochi",
    stars: 4,
    pricePerNight: 6700,
    rating: 4.6,
    amenities: ["Harbour view", "Cafe"],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
    description: "Sample Kochi stay.",
  },
  {
    id: "h-ixc-4",
    name: "Capitol Gardens Chandigarh",
    city: "IXC",
    area: "Sector 17",
    stars: 4,
    pricePerNight: 6400,
    rating: 4.4,
    amenities: ["Garden", "Breakfast"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Sample Chandigarh stay.",
  },
];

/** Flight airports (India + intl). Hotels use India-only set below. */
const ALLOWED_AIRPORTS = new Set(["DEL", "BOM", "BLR", "GOI", "MAA", "CCU", "DXB", "SIN", "BKK", "LON"]);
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

export function normalizeIndiaHotelCity(code, fallback = "GOI") {
  const c = String(code || fallback).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
  return INDIA_HOTEL_CITIES.has(c) ? c : fallback;
}

function withHotelMarkup(hotels) {
  return hotels.map((h) => ({
    ...h,
    pricePerNight: Math.max(0, Math.round(Number(h.pricePerNight) || 0) + HOTEL_LIVE_RATE_MARKUP_INR),
  }));
}

export async function searchFlights({ from, to, date: _date, adults: _adults }) {
  const origin = normalizeAirport(from, "DEL");
  const dest = normalizeAirport(to, "GOI");
  const flights =
    origin === SAMPLE_FLIGHT.from && dest === SAMPLE_FLIGHT.to
      ? [
          {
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
          },
        ]
      : [];

  return {
    source: "sample",
    message:
      "Sample flight data only. Live Amadeus search is disabled on this public app to prevent unauthenticated use of operator API credentials.",
    piRate: "1 Pi = $314159",
    flights,
  };
}

export async function searchHotels({ city, checkin: _checkin, nights: _nights, adults: _adults }) {
  const code = normalizeIndiaHotelCity(city, "GOI");
  const hotels = SAMPLE_HOTEL_ROWS.filter((h) => h.city === code);
  const priced = hotels.length
    ? hotels
    : SAMPLE_HOTEL_ROWS.filter((h) => h.city === "GOI").slice(0, 2).map((h) => ({ ...h, city: code }));
  for (const h of priced) {
    if (!getHotel(h.id)) {
      /* catalog is source of truth for checkout; search can show extras */
    }
  }

  return {
    source: "sample",
    message:
      "India hotel sample data. Live rates (when enabled) include ₹1000 operator markup before display.",
    piRate: "1 Pi = $314159",
    hotels: withHotelMarkup(priced),
    markupInr: HOTEL_LIVE_RATE_MARKUP_INR,
  };
}
