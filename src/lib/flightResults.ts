import type { Flight } from "../data/mock";

export type FlightSort = "cheapest" | "fastest" | "departure";
export type TimeBucket = "before6" | "am" | "pm" | "after6";

export function parseDurationMin(duration: string): number {
  const h = String(duration || "").match(/(\d+)\s*h/i);
  const m = String(duration || "").match(/(\d+)\s*m/i);
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
}

export function timeBucketOf(flight: Flight): TimeBucket {
  const hm = String(flight.depart || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!hm) return "am";
  const mins = Number(hm[1]) * 60 + Number(hm[2]);
  if (mins < 6 * 60) return "before6";
  if (mins < 12 * 60) return "am";
  if (mins < 18 * 60) return "pm";
  return "after6";
}

export function sortFlights(list: Flight[], sort: FlightSort): Flight[] {
  const copy = [...list];
  if (sort === "fastest") {
    return copy.sort((a, b) => parseDurationMin(a.duration) - parseDurationMin(b.duration) || a.price - b.price);
  }
  if (sort === "departure") {
    return copy.sort((a, b) => String(a.depart).localeCompare(String(b.depart)) || a.price - b.price);
  }
  return copy.sort((a, b) => a.price - b.price || parseDurationMin(a.duration) - parseDurationMin(b.duration));
}

export function dayLabel(date: string): string {
  if (!date) return "";
  const d = new Date(`${date}T12:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export function stopsLabel(stops: number): string {
  if (stops <= 0) return "Non-stop";
  if (stops === 1) return "1 stop";
  return `${stops} stops`;
}

export function airlineInitials(flight: Flight): string {
  if (flight.airlineCode) return flight.airlineCode.slice(0, 2).toUpperCase();
  const fromNo = String(flight.flightNo || "").match(/^([A-Z0-9]{1,3})\b/i);
  if (fromNo) return fromNo[1].toUpperCase();
  return String(flight.airline || "FL")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
