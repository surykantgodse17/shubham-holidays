import { flights as sampleFlights, hotels as sampleHotels, type Flight, type Hotel } from "../data/mock";
import { applyHotelLiveRateMarkup, indiaTopHotels, normalizeIndiaCityCode } from "../data/indiaHotels";
import { busesForRoute, type Bus } from "../data/indiaBuses";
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
    message:
      "Live flight search needs AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET. Showing sample data until those are set.",
    piRate: PI_RATE,
    flights: matched,
  };
}

function sampleHotelResponse(city: string): HotelSearchResponse {
  const code = normalizeIndiaCityCode(city);
  const pool = [...indiaTopHotels, ...sampleHotels.filter((h) => !indiaTopHotels.some((t) => t.id === h.id))];
  const matched = pool.filter((h) => h.city === code);
  const hotels = (matched.length ? matched : pool.filter((h) => h.city === "BOM").slice(0, 2).map((h) => ({ ...h, city: code }))).map(
    (h) => ({ ...h, pricePerNight: applyHotelLiveRateMarkup(h.pricePerNight) }),
  );
  return {
    source: "sample",
    message:
      "India hotel sample data. Live rates (when enabled) include operator markup; prices shown in Pi.",
    piRate: PI_RATE,
    hotels,
  };
}

/** POST so browsers always send Origin (required by the API origin guard). */
async function postJson<T>(url: string, body: Record<string, string | number | boolean>): Promise<T> {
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
  children?: string | number;
}): Promise<HotelSearchResponse> {
  try {
    return await postJson("/api/hotels", {
      city: opts.city,
      checkin: opts.checkin,
      nights: Number(opts.nights || 3),
      adults: Number(opts.adults || 2),
      children: Number(opts.children || 0),
    });
  } catch {
    return sampleHotelResponse(opts.city);
  }
}

function localBusResponse(from: string, to: string, passengers: number): BusSearchResponse {
  const matched = busesForRoute(from, to).filter((b) => b.seatsLeft >= passengers);
  return {
    source: "catalog",
    message: "Buses · Pi Payment Only",
    piRate: PI_RATE,
    buses: matched,
  };
}

export async function fetchBuses(opts: {
  from: string;
  to: string;
  date: string;
  passengers: string | number;
}): Promise<BusSearchResponse> {
  const pax = Math.min(6, Math.max(1, Number(opts.passengers) || 1));
  try {
    const data = await postJson<BusSearchResponse>("/api/hotels", {
      purpose: "bus-search",
      from: opts.from,
      to: opts.to,
      date: opts.date || "",
      passengers: pax,
    });
    return {
      ...data,
      message: sanitizeBusCustomerMessage(data.message),
      buses: data.buses || [],
    };
  } catch {
    return localBusResponse(opts.from, opts.to, pax);
  }
}

function sanitizeBusCustomerMessage(msg?: string) {
  const s = String(msg || "").trim();
  if (!s) return "Buses · Pi Payment Only";
  if (/pay2all|uat\b|sandbox|wallet|subscription|api\s*token/i.test(s)) {
    return "Bus service is temporarily unavailable.";
  }
  return s;
}

export type BusSeatLayout = {
  seats: { no: string; fare: number; available: boolean; ladies?: boolean; sleeper?: boolean }[];
  boardingPoints: { id: string; name: string; time: string }[];
  droppingPoints: { id: string; name: string; time: string }[];
};

export async function fetchBusSeatLayout(tripId: string): Promise<BusSeatLayout> {
  await ensureCsrfToken();
  const res = await fetch("/api/hotels", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...browserSessionHeaders(),
    },
    body: JSON.stringify({ purpose: "bus-seat-layout", tripId }),
  });
  const data = (await res.json()) as BusSeatLayout & { ok?: boolean; error?: string };
  if (!res.ok || data.ok === false) {
    throw new Error("Bus service is temporarily unavailable.");
  }
  return {
    seats: data.seats || [],
    boardingPoints: data.boardingPoints || [],
    droppingPoints: data.droppingPoints || [],
  };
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
