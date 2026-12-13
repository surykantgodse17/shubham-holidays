/**
 * India bus search — Pay2All live when configured, seed catalog fallback.
 */
import { pay2allConfigured } from "./pay2all.js";
import { customerBusMessage, searchPay2allBuses } from "./pay2allBuses.js";

const BUSES = [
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
    image:
      "https://images.unsplash.com/photo-1557223562-6c77ef16210f?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1557223562-6c77ef16210f?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1557223562-6c77ef16210f?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1557223562-6c77ef16210f?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1557223562-6c77ef16210f?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1557223562-6c77ef16210f?auto=format&fit=crop&w=900&q=80",
  },
];

const CITY_NAMES = {
  DEL: "New Delhi",
  BOM: "Mumbai",
  PNQ: "Pune",
  BLR: "Bengaluru",
  MAA: "Chennai",
  HYD: "Hyderabad",
  JAI: "Jaipur",
  AMD: "Ahmedabad",
  GOI: "Goa",
  LKO: "Lucknow",
  CCU: "Kolkata",
  NAG: "Nagpur",
};

export function normalizeBusCity(code, fallback = "DEL") {
  const c = String(code || "")
    .trim()
    .toUpperCase()
    .slice(0, 3);
  if (CITY_NAMES[c]) return c;
  return fallback;
}

export function getBus(id) {
  return BUSES.find((b) => b.id === id) || null;
}

export function listCatalogBuses() {
  return BUSES.map((b) => ({
    id: b.id,
    name: `${b.operator} ${b.busNo}`,
    from: b.from,
    to: b.to,
    price: b.price,
  }));
}

export function searchCatalogBuses({ from, to, date, passengers = 1 } = {}) {
  const origin = normalizeBusCity(from, "DEL");
  const dest = normalizeBusCity(to, "BOM");
  const pax = Math.min(6, Math.max(1, Number(passengers) || 1));
  const travelDate = String(date || "").slice(0, 10);

  if (origin === dest) {
    return {
      source: "catalog",
      message: "Choose different From and To cities.",
      piRate: "1 Pi = $314159",
      buses: [],
    };
  }

  const matched = BUSES.filter((b) => b.from === origin && b.to === dest && b.seatsLeft >= pax);
  return {
    source: "catalog",
    message: travelDate
      ? `Buses for ${travelDate} · Pi Payment Only`
      : "Buses · Pi Payment Only",
    piRate: "1 Pi = $314159",
    from: origin,
    to: dest,
    date: travelDate,
    passengers: pax,
    buses: matched.map((b) => ({ ...b })),
  };
}

export async function searchBuses(opts = {}) {
  if (pay2allConfigured()) {
    const live = await searchPay2allBuses(opts);
    if (live?.source === "live" && Array.isArray(live.buses) && live.buses.length) {
      return live;
    }
    if (live?.source === "error") {
      return {
        ...live,
        message: customerBusMessage(live.message),
      };
    }
  }
  return searchCatalogBuses(opts);
}
