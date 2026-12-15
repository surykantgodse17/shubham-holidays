import {
  buses as sampleBuses,
  flights as sampleFlights,
  hotels as sampleHotels,
  type Bus,
  type Flight,
  type Hotel,
} from "../data/mock";
import { browserSessionHeaders, clearBrowserSession, ensureCsrfToken } from "./csrf";

export type TravelSource = "live" | "sample" | "error" | "catalog";

export type FlightSearchResponse = {
  source: TravelSource;
  message?: string;
  piRate?: string;
  provider?: string;
  mode?: string;
  subscriptionRequired?: boolean;
  traceId?: string;
  flights: Flight[];
};

export type HotelSearchResponse = {
  source: TravelSource;
  message?: string;
  piRate?: string;
  hotels: Hotel[];
};

export type BusSearchResponse = {
  source: TravelSource;
  message?: string;
  piRate?: string;
  buses: Bus[];
};

const FLIGHT_KEY = "shubham-selected-flight";
const HOTEL_KEY = "shubham-selected-hotel";
const BUS_KEY = "shubham-selected-bus";
const PI_RATE = "1 Pi = $314159";

function sampleFlightResponse(from: string, to: string): FlightSearchResponse {
  const origin = from.toUpperCase();
  const dest = to.toUpperCase();
  const matched = sampleFlights.filter((f) => f.from === origin && f.to === dest);
  return {
    source: "sample",
    message: "Sample fares — labelled until live flight search is available.",
    piRate: PI_RATE,
    flights: matched,
  };
}

function sampleHotelResponse(city: string): HotelSearchResponse {
  const code = city.toUpperCase();
  const matched = sampleHotels.filter((h) => h.city === code);
  return {
    source: "sample",
    message:
      "Sample hotel data only. Live Amadeus search is disabled on this public app to prevent unauthenticated use of operator API credentials.",
    piRate: PI_RATE,
    hotels: matched.length ? matched : sampleHotels.slice(0, 2).map((h) => ({ ...h, city: code })),
  };
}

function sampleBusResponse(from: string, to: string): BusSearchResponse {
  const origin = from.toUpperCase();
  const dest = to.toUpperCase();
  const matched = sampleBuses.filter((b) => b.from === origin && b.to === dest);
  return {
    source: "sample",
    message: "Browse available coaches for this route, then continue to passenger details.",
    piRate: PI_RATE,
    buses: matched,
  };
}

/** POST so browsers always send Origin (required by the API origin guard). */
async function postJson<T>(url: string, body: Record<string, string | number>): Promise<T> {
  await ensureCsrfToken();
  const doFetch = () =>
    fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...browserSessionHeaders(),
      },
      body: JSON.stringify(body),
    });

  let res = await doFetch();
  if (!res.ok) {
    const text = await res.text();
    if (/missing browser session/i.test(text)) {
      clearBrowserSession();
      await ensureCsrfToken(true);
      res = await doFetch();
      if (!res.ok) {
        const retryText = await res.text();
        throw new Error(retryText || `Request failed (${res.status})`);
      }
      return res.json() as Promise<T>;
    }
    throw new Error(text || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function fetchFlights(opts: {
  from: string;
  to: string;
  date: string;
  adults: string | number;
  children?: string | number;
  infants?: string | number;
  returnDate?: string;
  cabinClass?: string;
  provider?: string;
}): Promise<FlightSearchResponse> {
  try {
    return await postJson("/api/flights", {
      from: opts.from,
      to: opts.to,
      date: opts.date,
      adults: Number(opts.adults || 1),
      children: Number(opts.children || 0),
      infants: Number(opts.infants || 0),
      returnDate: opts.returnDate || "",
      cabinClass: opts.cabinClass || "Economy",
      provider: opts.provider || "pay2all",
    });
  } catch {
    // Published static host may not mount Express — keep demo usable.
    return sampleFlightResponse(opts.from, opts.to);
  }
}

export async function fetchHotels(opts: {
  city: string;
  checkin: string;
  nights: string | number;
  adults: string | number;
}): Promise<HotelSearchResponse> {
  try {
    return await postJson("/api/hotels", {
      city: opts.city,
      checkin: opts.checkin,
      nights: Number(opts.nights || 3),
      adults: Number(opts.adults || 2),
    });
  } catch {
    return sampleHotelResponse(opts.city);
  }
}

export async function fetchBuses(opts: {
  from: string;
  to: string;
  date: string;
  adults: string | number;
}): Promise<BusSearchResponse> {
  try {
    return await postJson("/api/hotels", {
      purpose: "bus-search",
      from: opts.from,
      to: opts.to,
      date: opts.date,
      adults: Number(opts.adults || 1),
    });
  } catch {
    return sampleBusResponse(opts.from, opts.to);
  }
}

export function rememberFlight(flight: Flight) {
  sessionStorage.setItem(FLIGHT_KEY, JSON.stringify(flight));
}

export function recallFlight(id: string): Flight | null {
  try {
    const raw = sessionStorage.getItem(FLIGHT_KEY);
    if (!raw) return null;
    const flight = JSON.parse(raw) as Flight;
    return flight.id === id ? flight : null;
  } catch {
    return null;
  }
}

export function rememberHotel(hotel: Hotel) {
  sessionStorage.setItem(HOTEL_KEY, JSON.stringify(hotel));
}

export function recallHotel(id: string): Hotel | null {
  try {
    const raw = sessionStorage.getItem(HOTEL_KEY);
    if (!raw) return null;
    const hotel = JSON.parse(raw) as Hotel;
    return hotel.id === id ? hotel : null;
  } catch {
    return null;
  }
}

export function rememberBus(bus: Bus) {
  sessionStorage.setItem(BUS_KEY, JSON.stringify(bus));
}

export function recallBus(id: string): Bus | null {
  try {
    const raw = sessionStorage.getItem(BUS_KEY);
    if (!raw) return null;
    const bus = JSON.parse(raw) as Bus;
    return bus.id === id ? bus : null;
  } catch {
    return null;
  }
}
