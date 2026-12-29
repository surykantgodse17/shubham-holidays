import { airportCityName } from "./airports";

export type City = { code: string; name: string; country: string };

export const cities: City[] = [
  { code: "DEL", name: "New Delhi", country: "India" },
  { code: "BOM", name: "Mumbai", country: "India" },
  { code: "BLR", name: "Bengaluru", country: "India" },
  { code: "GOI", name: "Goa", country: "India" },
  { code: "MAA", name: "Chennai", country: "India" },
  { code: "CCU", name: "Kolkata", country: "India" },
  { code: "HYD", name: "Hyderabad", country: "India" },
  { code: "PNQ", name: "Pune", country: "India" },
  { code: "AMD", name: "Ahmedabad", country: "India" },
  { code: "COK", name: "Kochi", country: "India" },
  { code: "JAI", name: "Jaipur", country: "India" },
  { code: "LKO", name: "Lucknow", country: "India" },
  { code: "DXB", name: "Dubai", country: "UAE" },
  { code: "AUH", name: "Abu Dhabi", country: "UAE" },
  { code: "DOH", name: "Doha", country: "Qatar" },
  { code: "SIN", name: "Singapore", country: "Singapore" },
  { code: "KUL", name: "Kuala Lumpur", country: "Malaysia" },
  { code: "BKK", name: "Bangkok", country: "Thailand" },
  { code: "HKG", name: "Hong Kong", country: "Hong Kong" },
  { code: "NRT", name: "Tokyo Narita", country: "Japan" },
  { code: "LHR", name: "London Heathrow", country: "UK" },
  { code: "CDG", name: "Paris Charles de Gaulle", country: "France" },
  { code: "FRA", name: "Frankfurt", country: "Germany" },
  { code: "JFK", name: "New York JFK", country: "USA" },
  { code: "SFO", name: "San Francisco", country: "USA" },
  { code: "SYD", name: "Sydney", country: "Australia" },
  { code: "MLE", name: "Malé", country: "Maldives" },
  { code: "CMB", name: "Colombo", country: "Sri Lanka" },
  { code: "KTM", name: "Kathmandu", country: "Nepal" },
];

export type FlightBaggage = {
  cabin: string;
  checked: string;
};

export type FlightSegment = {
  from: string;
  to: string;
  depart: string;
  arrive: string;
  flightNo: string;
  duration?: string;
};

export type FlightFareOption = {
  id: string;
  fareName: string;
  price: number;
  resultIndex: string;
  refundable?: boolean;
  seatsLeft?: number | null;
  cabin?: string;
  baggage?: FlightBaggage;
};

export type Flight = {
  id: string;
  airline: string;
  airlineCode?: string;
  flightNo: string;
  from: string;
  to: string;
  depart: string;
  arrive: string;
  duration: string;
  stops: number;
  price: number;
  cabin: "Economy" | "Premium Economy" | "Business" | "First";
  baggage?: FlightBaggage;
  segments?: FlightSegment[];
  sample?: boolean;
  resultIndex?: string;
  traceId?: string;
  fareName?: string;
  fareOptions?: FlightFareOption[];
};

/** Single real-world IndiGo DEL→GOI service kept for demo booking. */
export const flights: Flight[] = [
  {
    id: "f1",
    airline: "IndiGo",
    flightNo: "6E 2145",
    from: "DEL",
    to: "GOI",
    depart: "06:40",
    arrive: "09:05",
    duration: "2h 25m",
    stops: 0,
    price: 4890,
    cabin: "Economy",
    baggage: {
      cabin: "7 kg cabin bag",
      checked: "15 kg checked baggage",
    },
    segments: [
      {
        from: "DEL",
        to: "GOI",
        depart: "06:40",
        arrive: "09:05",
        flightNo: "6E 2145",
        duration: "2h 25m",
      },
    ],
  },
];

export type Hotel = {
  id: string;
  name: string;
  city: string;
  area: string;
  stars: number;
  pricePerNight: number;
  rating: number;
  amenities: string[];
  image: string;
  description: string;
};

export const hotels: Hotel[] = [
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
    id: "h5",
    name: "Ridge House Manali",
    city: "DEL",
    area: "Day-trip hub / North India stays",
    stars: 3,
    pricePerNight: 4100,
    rating: 4.4,
    amenities: ["Mountain view", "Fireplace", "Homestyle meals"],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
    description: "Timber lodge feel with ridge views — ideal before a Himachal road trip.",
  },
  {
    id: "h6",
    name: "Creek Boutique Dubai",
    city: "DXB",
    area: "Al Seef",
    stars: 4,
    pricePerNight: 11200,
    rating: 4.6,
    amenities: ["Creek view", "Rooftop", "Breakfast"],
    image: "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=900&q=80",
    description: "Modern Arabian design on Dubai Creek with rooftop sunset lounges.",
  },
  {
    id: "h7",
    name: "Orchard Suites Singapore",
    city: "SIN",
    area: "Orchard",
    stars: 5,
    pricePerNight: 18600,
    rating: 4.9,
    amenities: ["Pool", "Spa", "Club access", "Shopping"],
    image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80",
    description: "Polished Orchard Road suites with a sky pool and seamless city access.",
  },
  {
    id: "h8",
    name: "Canal House Bangkok",
    city: "BKK",
    area: "Riverside",
    stars: 4,
    pricePerNight: 8900,
    rating: 4.5,
    amenities: ["River ferry", "Pool", "Thai breakfast"],
    image: "https://images.unsplash.com/photo-1445019980597-93fa8acb246c?auto=format&fit=crop&w=900&q=80",
    description: "Quiet riverside rooms with shuttle boats to the old city temples.",
  },
];

export type Listing = {
  id: string;
  title: string;
  type: "Package" | "Experience" | "Partner";
  place: string;
  duration: string;
  price: number;
  image: string;
  highlights: string[];
  description: string;
};

export const listings: Listing[] = [
  {
    id: "l1",
    title: "Kerala Backwaters Escape",
    type: "Package",
    place: "Alleppey · Kochi",
    duration: "4 nights",
    price: 28900,
    image: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Houseboat night", "Spice plantation", "Airport transfers"],
    description: "Slow canals, a private houseboat dinner, and a soft landing in Fort Kochi’s cafés.",
  },
  {
    id: "l2",
    title: "Himalayan Dawn Trek",
    type: "Experience",
    place: "Triund · McLeod Ganj",
    duration: "2 days",
    price: 6400,
    image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Guided trek", "Camp breakfast", "Local porter support"],
    description: "A short, rewarding ridge walk with sunrise over the Dhauladhar range.",
  },
  {
    id: "l3",
    title: "Goa Culinary Trail",
    type: "Partner",
    place: "Panaji · Fontainhas",
    duration: "Half day",
    price: 3200,
    image: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80",
    highlights: ["5 tastings", "Local host", "Heritage walk"],
    description: "Walk Fontainhas with a local host — petiscos, feni lore, and bakery finds.",
  },
  {
    id: "l4",
    title: "Rajasthan Fort Circuit",
    type: "Package",
    place: "Jaipur · Jodhpur",
    duration: "5 nights",
    price: 42500,
    image: "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Palace hotels", "Private guide", "Desert sunset"],
    description: "Forts by day, courtyard dinners by night — classic Rajasthan without the rush.",
  },
  {
    id: "l7",
    title: "Indian Pilgrimage Circuit",
    type: "Package",
    place: "Varanasi · Tirupati · Shirdi · Somnath",
    duration: "6 nights",
    price: 35900,
    image: "/pilgrimage/varanasi.jpg",
    highlights: ["Temple darshan", "Puja arrangements", "AC hotels", "Local transfers"],
    description:
      "Sacred circuit across India’s beloved shrines — calm travel, guided darshan, and comfortable stays.",
  },
  {
    id: "l8",
    title: "Goa Beach Escape",
    type: "Package",
    place: "North Goa · South Goa",
    duration: "3 nights",
    price: 18900,
    image: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Beach resort", "Breakfast", "Airport transfers", "Water sports option"],
    description: "Sun, sand, and slow evenings — a short coastal reset with resort stays and easy transfers.",
  },
  {
    id: "l9",
    title: "Kashmir Valley Retreat",
    type: "Package",
    place: "Srinagar · Gulmarg · Pahalgam",
    duration: "5 nights",
    price: 39900,
    image: "https://images.unsplash.com/photo-1566837497312-7be7830ae9b1?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Shikara ride", "Gulmarg gondola", "Houseboat night", "Local guide"],
    description: "Dal Lake mornings, pine valleys, and mountain air — Kashmir at an easy pace.",
  },
  {
    id: "l10",
    title: "Andaman Island Getaway",
    type: "Package",
    place: "Port Blair · Havelock",
    duration: "4 nights",
    price: 45900,
    image: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Ferry tickets", "Beach hotel", "Snorkel session", "Cellular Jail visit"],
    description: "Turquoise water, soft sand, and island hopping — Andaman without the planning stress.",
  },
  {
    id: "l11",
    title: "Golden Triangle Classic",
    type: "Package",
    place: "Delhi · Agra · Jaipur",
    duration: "5 nights",
    price: 48900,
    image: "https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=80",
    highlights: [
      "4-star hotels",
      "Taj Mahal sunrise",
      "Private AC car",
      "Delhi city tour",
      "Amber Fort",
      "Breakfast daily",
      "Airport transfers",
    ],
    description:
      "India’s iconic circuit — Old Delhi lanes, Taj at first light, and Jaipur’s forts with a private car and calm 4-star stays.",
  },
  {
    id: "l5",
    title: "Andaman Reef Snorkel",
    type: "Experience",
    place: "Havelock",
    duration: "1 day",
    price: 4800,
    image: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Certified guide", "Gear included", "Photo pack"],
    description: "Clear water reefs with a small-group boat and reef-safe kit.",
  },
  {
    id: "l6",
    title: "Mumbai Night Food Walk",
    type: "Partner",
    place: "Bandra · Hill Road",
    duration: "3 hours",
    price: 2100,
    image: "https://images.unsplash.com/photo-1567157577867-05ccb1388e66?auto=format&fit=crop&w=1200&q=80",
    highlights: ["Street classics", "Vegetarian options", "Local stories"],
    description: "From vada pav counters to late-night dessert — guided by a Bandra regular.",
  },
];

export const destinations = [
  {
    name: "Goa",
    blurb: "Palm coasts and slow evenings",
    image: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80",
    href: "/explore/l8",
  },
  {
    name: "Himalayas",
    blurb: "Ridges, mist, and quiet dawns",
    image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
    href: "/explore/l9",
  },
  {
    name: "Kerala",
    blurb: "Backwaters and green shade",
    image: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&q=80",
    href: "/explore/l1",
  },
];

/** Pilgrimage places — same strip layout as destinations; each opens its own photo. */
export type PilgrimageDestination = {
  id: string;
  name: string;
  blurb: string;
  image: string;
  href: string;
};

export const pilgrimageDestinations: PilgrimageDestination[] = [
  {
    id: "pil-varanasi",
    name: "Varanasi",
    blurb: "Ganga aarti and ancient ghats",
    image: "/pilgrimage/varanasi.jpg",
    href: "/explore/pil-varanasi",
  },
  {
    id: "pil-tirupati",
    name: "Tirupati",
    blurb: "Hills of Lord Venkateswara",
    image: "/pilgrimage/tirupati.jpg",
    href: "/explore/pil-tirupati",
  },
  {
    id: "pil-shirdi",
    name: "Shirdi",
    blurb: "Sai Baba’s sacred town",
    image: "/pilgrimage/shirdi.jpg",
    href: "/explore/pil-shirdi",
  },
  {
    id: "pil-somnath",
    name: "Somnath",
    blurb: "Jyotirlinga by the Arabian Sea",
    image: "/pilgrimage/somnath.jpg",
    href: "/explore/pil-somnath",
  },
  {
    id: "pil-amritsar",
    name: "Amritsar",
    blurb: "Golden Temple and langar",
    image: "/pilgrimage/amritsar.jpg",
    href: "/explore/pil-amritsar",
  },
  {
    id: "pil-rameswaram",
    name: "Rameswaram",
    blurb: "Island shrine of the south",
    image: "/pilgrimage/rameswaram.jpg",
    href: "/explore/pil-rameswaram",
  },
];

/** Domestic packages on the homepage — add/remove Package listings freely (no fixed count). */
export const domesticPackages = listings.filter(
  (l) => l.type === "Package" && l.id !== "l7",
);

export type InternationalPackage = {
  id: string;
  title: string;
  place: string;
  duration: string;
  price: number;
  image: string;
  inclusions: string[];
};

/** International tours on the homepage — add/remove entries freely (no fixed count). */
export const internationalPackages: InternationalPackage[] = [
  {
    id: "intl-dubai",
    title: "Dubai",
    place: "United Arab Emirates",
    duration: "4N / 5D",
    price: 64999,
    image: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1000&q=80",
    inclusions: [
      "Flight",
      "4-Star Hotel",
      "Breakfast",
      "Visa",
      "Burj Khalifa",
      "Desert Safari",
      "Dhow Cruise",
      "Dubai City Tour",
      "Airport Transfers",
    ],
  },
  {
    id: "intl-singapore",
    title: "Singapore",
    place: "Singapore",
    duration: "4N / 5D",
    price: 74999,
    image: "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1000&q=80",
    inclusions: [
      "Flight",
      "4-Star Hotel",
      "Breakfast",
      "Visa",
      "Universal Studios",
      "Marina Bay Sands",
      "Sentosa Island",
      "Night Safari",
      "Airport Transfers",
    ],
  },
  {
    id: "intl-malaysia",
    title: "Malaysia",
    place: "Kuala Lumpur · Genting",
    duration: "4N / 5D",
    price: 54999,
    image: "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=1000&q=80",
    inclusions: [
      "Flight",
      "4-Star Hotel",
      "Breakfast",
      "Visa",
      "Kuala Lumpur City Tour",
      "Genting Highlands",
      "Batu Caves",
      "Sunway Lagoon",
    ],
  },
  {
    id: "intl-thailand",
    title: "Thailand",
    place: "Bangkok · Pattaya",
    duration: "4N / 5D",
    price: 49999,
    // Wat Arun, Bangkok. Photo: KOSIN SUKHUM, Wikimedia Commons, CC BY-SA 4.0.
    // https://commons.wikimedia.org/wiki/File:Wat_Arun_Ratchawararam_Ratchawaramahawihan.jpg
    image: "/thailand-wat-arun.jpg",
    inclusions: [
      "Flight",
      "4-Star Hotel",
      "Breakfast",
      "Visa on Arrival assist",
      "Bangkok City Tour",
      "Coral Island",
      "Alcazar Show",
      "Airport Transfers",
    ],
  },
  {
    id: "intl-maldives",
    title: "Maldives",
    place: "Male · Island Resort",
    duration: "3N / 4D",
    price: 89999,
    image: "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1000&q=80",
    inclusions: [
      "Flight",
      "Resort stay",
      "Breakfast & dinner",
      "Speedboat / seaplane transfer",
      "Snorkel session",
      "Beach villa / room",
    ],
  },
  {
    id: "intl-vietnam",
    title: "Vietnam",
    place: "Hanoi · Halong · Da Nang",
    duration: "5N / 6D",
    price: 59999,
    image: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1000&q=80",
    inclusions: [
      "Flight",
      "4-Star Hotel",
      "Breakfast",
      "Visa assist",
      "Halong Bay cruise",
      "Hanoi city tour",
      "Airport Transfers",
    ],
  },
];

/** Support chat Tour Packages list — same domestic + international package data as Home. */
export type TourPackageCard = {
  id: string;
  title: string;
  place: string;
  duration: string;
  price: number;
  image: string;
  kind: "domestic" | "international";
};

export function tourPackagesForSupport(): TourPackageCard[] {
  const domestic: TourPackageCard[] = domesticPackages.map((p) => ({
    id: p.id,
    title: p.title,
    place: p.place,
    duration: p.duration,
    price: p.price,
    image: p.image,
    kind: "domestic",
  }));
  const intl: TourPackageCard[] = internationalPackages.map((p) => ({
    id: p.id,
    title: p.title,
    place: p.place,
    duration: p.duration,
    price: p.price,
    image: p.image,
    kind: "international",
  }));
  return [...domestic, ...intl];
}

export type PackageService = {
  id: string;
  name: string;
  price: number;
};

type ServiceLine = { name: string; price: number };

/**
 * Real per-service INR (not equal-split). Hotel/resort always highest.
 * Sum of lines === package catalog price.
 */
const PACKAGE_SERVICE_LINES: Record<string, ServiceLine[]> = {
  // Domestic packages
  l1: [
    { name: "Houseboat night", price: 18000 },
    { name: "Spice plantation", price: 5900 },
    { name: "Airport transfers", price: 5000 },
  ],
  l4: [
    { name: "Palace hotels", price: 28000 },
    { name: "Private guide", price: 6500 },
    { name: "Desert sunset", price: 8000 },
  ],
  l7: [
    { name: "Temple darshan", price: 4500 },
    { name: "Puja arrangements", price: 3400 },
    { name: "AC hotels", price: 22000 },
    { name: "Local transfers", price: 6000 },
  ],
  l8: [
    { name: "Beach resort", price: 12000 },
    { name: "Breakfast", price: 2100 },
    { name: "Airport transfers", price: 2800 },
    { name: "Water sports option", price: 2000 },
  ],
  l9: [
    { name: "Shikara ride", price: 3500 },
    { name: "Gulmarg gondola", price: 4500 },
    { name: "Houseboat night", price: 25000 },
    { name: "Local guide", price: 6900 },
  ],
  l10: [
    { name: "Ferry tickets", price: 6500 },
    { name: "Beach hotel", price: 28000 },
    { name: "Snorkel session", price: 5400 },
    { name: "Cellular Jail visit", price: 6000 },
  ],
  l11: [
    { name: "4-star hotels", price: 28000 },
    { name: "Taj Mahal sunrise", price: 2000 },
    { name: "Private AC car", price: 7000 },
    { name: "Delhi city tour", price: 3500 },
    { name: "Amber Fort", price: 3200 },
    { name: "Breakfast daily", price: 2400 },
    { name: "Airport transfers", price: 2800 },
  ],
  // Experiences / partners (unequal real amounts; sum === listing price)
  l2: [
    { name: "Guided trek", price: 3500 },
    { name: "Camp breakfast", price: 1200 },
    { name: "Local porter support", price: 1700 },
  ],
  l3: [
    { name: "5 tastings", price: 1500 },
    { name: "Local host", price: 1000 },
    { name: "Heritage walk", price: 700 },
  ],
  l5: [
    { name: "Certified guide", price: 2200 },
    { name: "Gear included", price: 1500 },
    { name: "Photo pack", price: 1100 },
  ],
  l6: [
    { name: "Street classics", price: 900 },
    { name: "Vegetarian options", price: 500 },
    { name: "Local stories", price: 700 },
  ],
  // International — Dubai uses spec service amounts
  "intl-dubai": [
    { name: "Flight", price: 15499 },
    { name: "4-Star Hotel", price: 22000 },
    { name: "Breakfast", price: 1500 },
    { name: "Visa", price: 7500 },
    { name: "Burj Khalifa", price: 4500 },
    { name: "Desert Safari", price: 5000 },
    { name: "Dhow Cruise", price: 3500 },
    { name: "Dubai City Tour", price: 3000 },
    { name: "Airport Transfers", price: 2500 },
  ],
  "intl-singapore": [
    { name: "Flight", price: 20000 },
    { name: "4-Star Hotel", price: 28000 },
    { name: "Breakfast", price: 1800 },
    { name: "Visa", price: 5000 },
    { name: "Universal Studios", price: 6500 },
    { name: "Marina Bay Sands", price: 3500 },
    { name: "Sentosa Island", price: 4200 },
    { name: "Night Safari", price: 3999 },
    { name: "Airport Transfers", price: 2000 },
  ],
  "intl-malaysia": [
    { name: "Flight", price: 15000 },
    { name: "4-Star Hotel", price: 22000 },
    { name: "Breakfast", price: 1500 },
    { name: "Visa", price: 3000 },
    { name: "Kuala Lumpur City Tour", price: 3500 },
    { name: "Genting Highlands", price: 4500 },
    { name: "Batu Caves", price: 1499 },
    { name: "Sunway Lagoon", price: 4000 },
  ],
  "intl-thailand": [
    { name: "Flight", price: 14000 },
    { name: "4-Star Hotel", price: 20000 },
    { name: "Breakfast", price: 1500 },
    { name: "Visa on Arrival assist", price: 2000 },
    { name: "Bangkok City Tour", price: 3500 },
    { name: "Coral Island", price: 4500 },
    { name: "Alcazar Show", price: 2500 },
    { name: "Airport Transfers", price: 1999 },
  ],
  "intl-maldives": [
    { name: "Flight", price: 25000 },
    { name: "Resort stay", price: 38000 },
    { name: "Breakfast & dinner", price: 8000 },
    { name: "Speedboat / seaplane transfer", price: 9000 },
    { name: "Snorkel session", price: 4000 },
    { name: "Beach villa / room", price: 5999 },
  ],
  "intl-vietnam": [
    { name: "Flight", price: 18000 },
    { name: "4-Star Hotel", price: 24000 },
    { name: "Breakfast", price: 1800 },
    { name: "Visa assist", price: 2500 },
    { name: "Halong Bay cruise", price: 7000 },
    { name: "Hanoi city tour", price: 3699 },
    { name: "Airport Transfers", price: 3000 },
  ],
};

function servicesFromLines(packageId: string, lines: ServiceLine[]): PackageService[] {
  return lines.map((line, i) => ({
    id: `${packageId}-svc-${i}`,
    name: line.name,
    price: line.price,
  }));
}

/** Real per-service INR lines; sum matches catalog package price. No equal-split. */
export function getPackageServices(listing: Listing): PackageService[] {
  // Per-shrine pilgrimage tiles book the same circuit service lines as l7.
  const priceKey = listing.id.startsWith("pil-") ? "l7" : listing.id;
  const lines = PACKAGE_SERVICE_LINES[priceKey];
  if (!lines?.length) {
    throw new Error(`Missing real service prices for package ${listing.id}`);
  }
  const sum = lines.reduce((s, line) => s + line.price, 0);
  if (sum !== listing.price) {
    throw new Error(
      `Service prices for ${listing.id} sum to ${sum}, catalog price is ${listing.price}`,
    );
  }
  return servicesFromLines(listing.id, lines);
}

/** Resolve domestic listings, pilgrimage places, or international packages for book → checkout. */
export function findBookablePackage(id: string): Listing | null {
  const listing = listings.find((l) => l.id === id);
  if (listing) return listing;

  const shrine = pilgrimageDestinations.find((d) => d.id === id);
  if (shrine) {
    const circuit = listings.find((l) => l.id === "l7");
    if (!circuit) return null;
    return {
      id: shrine.id,
      title: `${shrine.name} · Pilgrimage`,
      type: "Package",
      place: shrine.name,
      duration: circuit.duration,
      price: circuit.price,
      image: shrine.image,
      highlights: circuit.highlights,
      description: `${shrine.blurb}. Part of the Indian Pilgrimage Circuit — calm travel, guided darshan, and comfortable stays.`,
    };
  }

  const intl = internationalPackages.find((p) => p.id === id);
  if (!intl) return null;
  return {
    id: intl.id,
    title: intl.title,
    type: "Package",
    place: intl.place,
    duration: intl.duration,
    price: intl.price,
    image: intl.image,
    highlights: intl.inclusions,
    description: `${intl.title} · ${intl.place} · ${intl.duration}. Includes ${intl.inclusions.join(", ")}.`,
  };
}

export type RechargeOperatorId = "airtel" | "vodafone" | "jio" | "bsnl";

export type DthOperatorId = "tataplay" | "airteldth" | "dishtv" | "d2h" | "sundirect";

export type DthOperator = {
  id: DthOperatorId;
  name: string;
  shortName: string;
  providerId: number;
};

/** DTH operators — Pay2All provider_id 5–9. */
export const dthOperators: DthOperator[] = [
  { id: "tataplay", name: "Tata Play", shortName: "Tata", providerId: 5 },
  { id: "airteldth", name: "Airtel Digital TV", shortName: "Airtel", providerId: 6 },
  { id: "dishtv", name: "Dish TV", shortName: "Dish", providerId: 7 },
  { id: "d2h", name: "d2h", shortName: "d2h", providerId: 8 },
  { id: "sundirect", name: "Sun Direct", shortName: "Sun", providerId: 9 },
];

export type RechargeOperator = {
  id: RechargeOperatorId;
  name: string;
  shortName: string;
  /** Pay2All provider_id for Plan Lookup + /recharge. */
  providerId: number;
};

/** Telecom circles for prepaid form (display / admin). */
export const rechargeCircles = [
  "Maharashtra & Goa",
  "Delhi NCR",
  "Mumbai",
  "Kolkata",
  "Chennai",
  "Karnataka",
  "Andhra Pradesh & Telangana",
  "Gujarat",
  "Rajasthan",
  "Uttar Pradesh (East)",
  "Uttar Pradesh (West)",
  "Madhya Pradesh & Chhattisgarh",
  "Bihar & Jharkhand",
  "Punjab",
  "Haryana",
  "Kerala",
  "Tamil Nadu",
  "West Bengal",
  "Assam",
  "North East",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Orissa",
  "All India / Other",
] as const;

export type RechargePlan = {
  id: string;
  operator: RechargeOperatorId;
  amount: number;
  /** Short chip label (Popular / Data / Long validity). */
  label: string;
  validity: string;
  data: string;
  sms: string;
  calls: string;
  /** Circle note — Maharashtra & Goa popular or all-India common packs. */
  circle: string;
  benefits: string;
};

/** Prepaid operators shown on Mobile Recharge (Mainnet 02). Pay2All provider_id 1–4. */
export const rechargeOperators: RechargeOperator[] = [
  { id: "jio", name: "Jio", shortName: "Jio", providerId: 2 },
  { id: "airtel", name: "Airtel", shortName: "Airtel", providerId: 1 },
  { id: "vodafone", name: "Vodafone Idea", shortName: "Vi", providerId: 3 },
  { id: "bsnl", name: "BSNL", shortName: "BSNL", providerId: 4 },
];

/**
 * Must match server/catalog.js RECHARGES ids and amounts.
 * Dec 2026 popular prepaid packs (Maharashtra & Goa / all-India common),
 * sourced from public tariff listings — demo catalog only (no operator API).
 */
export const rechargePlans: RechargePlan[] = [
  {
    id: "rc-airtel-199",
    operator: "airtel",
    amount: 199,
    label: "Light data",
    validity: "28 days",
    data: "2 GB total",
    sms: "100 SMS/day",
    calls: "Unlimited local / STD / roaming",
    circle: "All-India popular",
    benefits: "Entry voice + light data pack",
  },
  {
    id: "rc-airtel-349",
    operator: "airtel",
    amount: 349,
    label: "Popular",
    validity: "28 days",
    data: "Unlimited 5G + 1.5 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited local / STD / roaming",
    circle: "Maharashtra & Goa",
    benefits: "Adobe Express Premium (12 mo) · HelloTunes · Airtel Safe",
  },
  {
    id: "rc-airtel-399",
    operator: "airtel",
    amount: 399,
    label: "Unlimited data",
    validity: "28 days",
    data: "Unlimited 4G + 5G",
    sms: "100 SMS/day",
    calls: "Unlimited local / STD / roaming",
    circle: "Maharashtra & Goa",
    benefits: "Truly unlimited data on eligible 5G phones · Adobe Express Premium",
  },
  {
    id: "rc-airtel-979",
    operator: "airtel",
    amount: 979,
    label: "Long validity",
    validity: "84 days",
    data: "Unlimited 5G + 2 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited local / STD / roaming",
    circle: "All-India popular",
    benefits: "3-month validity · Adobe Express Premium · Airtel Safe",
  },
  {
    id: "rc-vi-349",
    operator: "vodafone",
    amount: 349,
    label: "Popular",
    validity: "28 days",
    data: "1.5 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "Maharashtra & Goa",
    benefits: "Hero: night binge (12AM–6AM) · weekend rollover · 2 GB Data Delight · Vi Movies & TV",
  },
  {
    id: "rc-vi-365",
    operator: "vodafone",
    amount: 365,
    label: "SuperHero",
    validity: "28 days",
    data: "2 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "Maharashtra & Goa",
    benefits: "Half-day unlimited (12AM–12PM) · weekend rollover · Data Delight · Vi Movies & TV",
  },
  {
    id: "rc-vi-398",
    operator: "vodafone",
    amount: 398,
    label: "NonStop",
    validity: "28 days",
    data: "Unlimited 4G/5G",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "Maharashtra & Goa",
    benefits: "NonStop Hero — no daily data cap (FUP)",
  },
  {
    id: "rc-vi-859",
    operator: "vodafone",
    amount: 859,
    label: "Long validity",
    validity: "84 days",
    data: "1.5 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "All-India popular",
    benefits: "Hero benefits · night binge · weekend rollover",
  },
  {
    id: "rc-jio-299",
    operator: "jio",
    amount: 299,
    label: "Value",
    validity: "28 days",
    data: "1.5 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "Maharashtra & Goa",
    benefits: "JioTV · JioAICloud",
  },
  {
    id: "rc-jio-349",
    operator: "jio",
    amount: 349,
    label: "Popular",
    validity: "28 days",
    data: "Unlimited 5G + 2 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "Maharashtra & Goa",
    benefits: "JioHotstar Mobile · Canva Pro Lite (12 mo) · JioTV · JioAICloud",
  },
  {
    id: "rc-jio-399",
    operator: "jio",
    amount: 399,
    label: "Entertainment",
    validity: "28 days",
    data: "Unlimited 5G + 2.5 GB/day",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "Maharashtra & Goa",
    benefits: "JioHotstar Mobile+Hollywood · JioGames · FanCode · Canva Pro (12 mo)",
  },
  {
    id: "rc-jio-899",
    operator: "jio",
    amount: 899,
    label: "Long validity",
    validity: "90 days",
    data: "Unlimited 5G + 2 GB/day + 20 GB extra",
    sms: "100 SMS/day",
    calls: "Unlimited calls",
    circle: "All-India popular",
    benefits: "≈200 GB total · JioHotstar Mobile · Canva Pro Lite · JioAICloud",
  },
];

export function cityName(code: string): string {
  const fromMain = cities.find((c) => c.code === code)?.name;
  if (fromMain) return fromMain;
  const fromAirports = airportCityName(code);
  if (fromAirports !== code) return fromAirports;
  const extras: Record<string, string> = {
    LON: "London",
  };
  return extras[code] ?? code;
}

export function formatINR(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}
