/** India bus cities and seed inventory (self-hosted; no third-party bus API). */

export type BusCity = { code: string; name: string };

export const indiaBusCities: BusCity[] = [
  { code: "DEL", name: "New Delhi" },
  { code: "BOM", name: "Mumbai" },
  { code: "PNQ", name: "Pune" },
  { code: "BLR", name: "Bengaluru" },
  { code: "MAA", name: "Chennai" },
  { code: "HYD", name: "Hyderabad" },
  { code: "JAI", name: "Jaipur" },
  { code: "AMD", name: "Ahmedabad" },
  { code: "GOI", name: "Goa" },
  { code: "LKO", name: "Lucknow" },
  { code: "CCU", name: "Kolkata" },
  { code: "NAG", name: "Nagpur" },
];

export type BusType = "AC Sleeper" | "AC Seater" | "Non-AC Seater" | "Volvo Multi-Axle";

export type Bus = {
  id: string;
  operator: string;
  busNo: string;
  from: string;
  to: string;
  depart: string;
  arrive: string;
  duration: string;
  busType: BusType;
  seatsLeft: number;
  /** Catalog fare per passenger (INR). */
  price: number;
  rating: number;
  amenities: string[];
  image: string;
  /** Live inventory (server); provider name never shown in UI. */
  live?: boolean;
  tripId?: string;
};

const BUS_IMG =
  "https://images.unsplash.com/photo-1557223562-6c77ef16210f?auto=format&fit=crop&w=900&q=80";
const BUS_IMG_2 =
  "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=900&q=80";
const BUS_IMG_3 =
  "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=80";

/** Seed routes — mirrored in server/catalog.js for Pi pricing. */
export const indiaBuses: Bus[] = [
  {
    id: "bus-del-bom-1",
    operator: "Shubham Travels",
    busNo: "ST 2101",
    from: "DEL",
    to: "BOM",
    depart: "18:30",
    arrive: "12:45",
    duration: "18h 15m",
    busType: "Volvo Multi-Axle",
    seatsLeft: 18,
    price: 1899,
    rating: 4.5,
    amenities: ["Wi‑Fi", "Blanket", "Charging point", "Water bottle"],
    image: BUS_IMG,
  },
  {
    id: "bus-del-bom-2",
    operator: "Royal Roadways",
    busNo: "RR 8840",
    from: "DEL",
    to: "BOM",
    depart: "20:00",
    arrive: "14:30",
    duration: "18h 30m",
    busType: "AC Sleeper",
    seatsLeft: 12,
    price: 1599,
    rating: 4.2,
    amenities: ["Blanket", "Charging point"],
    image: BUS_IMG_2,
  },
  {
    id: "bus-bom-pnq-1",
    operator: "Deccan Express",
    busNo: "DE 4412",
    from: "BOM",
    to: "PNQ",
    depart: "07:15",
    arrive: "11:00",
    duration: "3h 45m",
    busType: "AC Seater",
    seatsLeft: 28,
    price: 499,
    rating: 4.4,
    amenities: ["Charging point", "Water bottle"],
    image: BUS_IMG_3,
  },
  {
    id: "bus-bom-pnq-2",
    operator: "Shivneri Link",
    busNo: "SL 102",
    from: "BOM",
    to: "PNQ",
    depart: "15:45",
    arrive: "19:40",
    duration: "3h 55m",
    busType: "Non-AC Seater",
    seatsLeft: 35,
    price: 349,
    rating: 4.0,
    amenities: ["Water bottle"],
    image: BUS_IMG,
  },
  {
    id: "bus-del-jai-1",
    operator: "Pink City Riders",
    busNo: "PC 3301",
    from: "DEL",
    to: "JAI",
    depart: "06:00",
    arrive: "11:30",
    duration: "5h 30m",
    busType: "AC Seater",
    seatsLeft: 22,
    price: 699,
    rating: 4.3,
    amenities: ["Wi‑Fi", "Charging point"],
    image: BUS_IMG_2,
  },
  {
    id: "bus-del-jai-2",
    operator: "Rajasthan Express",
    busNo: "RE 778",
    from: "DEL",
    to: "JAI",
    depart: "22:15",
    arrive: "04:00",
    duration: "5h 45m",
    busType: "AC Sleeper",
    seatsLeft: 14,
    price: 899,
    rating: 4.6,
    amenities: ["Blanket", "Charging point", "Water bottle"],
    image: BUS_IMG_3,
  },
  {
    id: "bus-blr-maa-1",
    operator: "South Coast Lines",
    busNo: "SC 560",
    from: "BLR",
    to: "MAA",
    depart: "21:30",
    arrive: "05:45",
    duration: "8h 15m",
    busType: "Volvo Multi-Axle",
    seatsLeft: 20,
    price: 1199,
    rating: 4.5,
    amenities: ["Wi‑Fi", "Blanket", "Charging point"],
    image: BUS_IMG,
  },
  {
    id: "bus-blr-maa-2",
    operator: "Chennai Connect",
    busNo: "CC 219",
    from: "BLR",
    to: "MAA",
    depart: "08:00",
    arrive: "16:30",
    duration: "8h 30m",
    busType: "AC Seater",
    seatsLeft: 26,
    price: 849,
    rating: 4.1,
    amenities: ["Charging point", "Water bottle"],
    image: BUS_IMG_2,
  },
  {
    id: "bus-hyd-blr-1",
    operator: "Deccan Volvo",
    busNo: "DV 901",
    from: "HYD",
    to: "BLR",
    depart: "22:45",
    arrive: "07:15",
    duration: "8h 30m",
    busType: "Volvo Multi-Axle",
    seatsLeft: 16,
    price: 1299,
    rating: 4.7,
    amenities: ["Wi‑Fi", "Blanket", "Charging point", "Water bottle"],
    image: BUS_IMG_3,
  },
  {
    id: "bus-hyd-blr-2",
    operator: "Garden City Bus",
    busNo: "GC 445",
    from: "HYD",
    to: "BLR",
    depart: "10:30",
    arrive: "19:00",
    duration: "8h 30m",
    busType: "AC Seater",
    seatsLeft: 24,
    price: 799,
    rating: 4.2,
    amenities: ["Charging point"],
    image: BUS_IMG,
  },
  {
    id: "bus-amd-bom-1",
    operator: "Gujarat Link",
    busNo: "GL 1204",
    from: "AMD",
    to: "BOM",
    depart: "21:00",
    arrive: "07:30",
    duration: "10h 30m",
    busType: "AC Sleeper",
    seatsLeft: 15,
    price: 1099,
    rating: 4.4,
    amenities: ["Blanket", "Charging point", "Water bottle"],
    image: BUS_IMG_2,
  },
  {
    id: "bus-bom-goi-1",
    operator: "Konkan Cruise",
    busNo: "KC 808",
    from: "BOM",
    to: "GOI",
    depart: "19:45",
    arrive: "07:00",
    duration: "11h 15m",
    busType: "AC Sleeper",
    seatsLeft: 11,
    price: 1399,
    rating: 4.5,
    amenities: ["Blanket", "Charging point", "Water bottle"],
    image: BUS_IMG_3,
  },
  {
    id: "bus-del-lko-1",
    operator: "Awadh Express",
    busNo: "AE 333",
    from: "DEL",
    to: "LKO",
    depart: "23:00",
    arrive: "07:20",
    duration: "8h 20m",
    busType: "AC Sleeper",
    seatsLeft: 17,
    price: 999,
    rating: 4.3,
    amenities: ["Blanket", "Charging point"],
    image: BUS_IMG,
  },
  {
    id: "bus-pnq-goi-1",
    operator: "Sahyadri Travels",
    busNo: "SY 612",
    from: "PNQ",
    to: "GOI",
    depart: "20:30",
    arrive: "06:45",
    duration: "10h 15m",
    busType: "Volvo Multi-Axle",
    seatsLeft: 19,
    price: 1499,
    rating: 4.6,
    amenities: ["Wi‑Fi", "Blanket", "Charging point"],
    image: BUS_IMG_2,
  },
  {
    id: "bus-jai-amd-1",
    operator: "Desert Highway",
    busNo: "DH 505",
    from: "JAI",
    to: "AMD",
    depart: "21:15",
    arrive: "07:00",
    duration: "9h 45m",
    busType: "AC Seater",
    seatsLeft: 23,
    price: 899,
    rating: 4.1,
    amenities: ["Charging point", "Water bottle"],
    image: BUS_IMG_3,
  },
  {
    id: "bus-maa-hyd-1",
    operator: "Coastal Connector",
    busNo: "CO 770",
    from: "MAA",
    to: "HYD",
    depart: "19:00",
    arrive: "06:30",
    duration: "11h 30m",
    busType: "AC Sleeper",
    seatsLeft: 13,
    price: 1199,
    rating: 4.4,
    amenities: ["Blanket", "Charging point", "Water bottle"],
    image: BUS_IMG,
  },
];

export function normalizeBusCityCode(input: string | null | undefined): string {
  const raw = String(input || "")
    .trim()
    .toUpperCase();
  if (!raw) return "";
  const byCode = indiaBusCities.find((c) => c.code === raw);
  if (byCode) return byCode.code;
  const byName = indiaBusCities.find(
    (c) => c.name.toLowerCase() === String(input || "").trim().toLowerCase(),
  );
  return byName?.code || raw.slice(0, 3);
}

export function resolveBusCity(input: string | null | undefined): BusCity | null {
  const code = normalizeBusCityCode(input);
  return indiaBusCities.find((c) => c.code === code) || null;
}

export function busCityName(code: string): string {
  return indiaBusCities.find((c) => c.code === code)?.name || code;
}

export function busesForRoute(from: string, to: string): Bus[] {
  const origin = normalizeBusCityCode(from);
  const dest = normalizeBusCityCode(to);
  return indiaBuses.filter((b) => b.from === origin && b.to === dest);
}

export function findBusById(id: string): Bus | null {
  return indiaBuses.find((b) => b.id === id) || null;
}
