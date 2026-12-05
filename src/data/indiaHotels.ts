import type { City, Hotel } from "./mock";

/** India hotel cities only — enterable/selectable on Hotels search. */
export const indiaHotelCities: City[] = [
  { code: "DEL", name: "New Delhi", country: "India" },
  { code: "BOM", name: "Mumbai", country: "India" },
  { code: "BLR", name: "Bengaluru", country: "India" },
  { code: "GOI", name: "Goa", country: "India" },
  { code: "MAA", name: "Chennai", country: "India" },
  { code: "CCU", name: "Kolkata", country: "India" },
  { code: "HYD", name: "Hyderabad", country: "India" },
  { code: "PNQ", name: "Pune", country: "India" },
  { code: "JAI", name: "Jaipur", country: "India" },
  { code: "AMD", name: "Ahmedabad", country: "India" },
  { code: "COK", name: "Kochi", country: "India" },
  { code: "IXC", name: "Chandigarh", country: "India" },
];

/** Operator markup added to live (and search) hotel rates before display. */
export const HOTEL_LIVE_RATE_MARKUP_INR = 1000;

export const NATIONALITIES = [
  "Indian",
  "American",
  "British",
  "Emirati",
  "Singaporean",
  "Other",
] as const;

export type StarCategory = 3 | 4 | 5;

/** Curated top hotels per India city (preview + sample search). */
export const indiaTopHotels: Hotel[] = [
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
];

export function indiaCityName(codeOrName: string): string {
  const raw = codeOrName.trim();
  const byCode = indiaHotelCities.find((c) => c.code.toLowerCase() === raw.toLowerCase());
  if (byCode) return byCode.name;
  const byName = indiaHotelCities.find((c) => c.name.toLowerCase() === raw.toLowerCase());
  return byName?.name ?? raw;
}

/** Resolve typed city text or IATA code to an India hotel city code. */
export function resolveIndiaHotelCity(input: string): City | null {
  const raw = input.trim().toLowerCase();
  if (!raw) return null;
  return (
    indiaHotelCities.find((c) => c.code.toLowerCase() === raw) ||
    indiaHotelCities.find((c) => c.name.toLowerCase() === raw) ||
    indiaHotelCities.find((c) => c.name.toLowerCase().startsWith(raw)) ||
    null
  );
}

/** Normalize to an India hotel IATA code (defaults to GOI). */
export function normalizeIndiaCityCode(input: string, fallback = "GOI"): string {
  return resolveIndiaHotelCity(input)?.code ?? fallback;
}

export function topHotelsForCity(cityCode: string, starCategory?: number): Hotel[] {
  const code = cityCode.toUpperCase();
  let list = indiaTopHotels.filter((h) => h.city === code);
  if (starCategory && starCategory > 0) {
    list = list.filter((h) => h.stars === starCategory);
  }
  return [...list].sort((a, b) => b.rating - a.rating).slice(0, 6);
}

export function applyHotelLiveRateMarkup(pricePerNight: number): number {
  return Math.max(0, Math.round(Number(pricePerNight) || 0) + HOTEL_LIVE_RATE_MARKUP_INR);
}

export function nightsBetween(checkin: string, checkout: string): number {
  if (!checkin || !checkout) return 1;
  const a = new Date(`${checkin}T00:00:00Z`);
  const b = new Date(`${checkout}T00:00:00Z`);
  const diff = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  return Math.min(14, Math.max(1, diff));
}

export function defaultCheckout(checkin: string, nights = 3): string {
  const d = new Date(`${checkin}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + nights);
  return d.toISOString().slice(0, 10);
}
