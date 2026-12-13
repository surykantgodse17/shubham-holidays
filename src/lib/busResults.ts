import type { Bus } from "../data/indiaBuses";

export type BusSort = "cheapest" | "fastest" | "departure" | "seats";
export type TimeBucket = "before6" | "am" | "pm" | "after6";
export type TypeFilter = "ac" | "nonac" | "seater" | "sleeper";

export function clock12(hhmm: string) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm || "—";
  const h = Number(m[1]);
  const min = m[2];
  const am = h < 12;
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${min} ${am ? "AM" : "PM"}`;
}

export function dayLabel(iso: string) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).toUpperCase();
}

export function addDays(iso: string, days: number) {
  if (!iso || !days) return iso;
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function durationMinutes(bus: Bus) {
  if (Number.isFinite(bus.durationMin) && (bus.durationMin || 0) > 0) return bus.durationMin || 0;
  const s = String(bus.duration || "");
  const hm = s.match(/(\d+)\s*h(?:ours?)?\s*(\d+)?/i);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] || 0);
  return 0;
}

export function departHour(bus: Bus) {
  const m = String(bus.depart || "").match(/^(\d{1,2}):/);
  return m ? Number(m[1]) : -1;
}

export function timeBucketOf(bus: Bus): TimeBucket | "" {
  const h = departHour(bus);
  if (h < 0) return "";
  if (h < 6) return "before6";
  if (h < 12) return "am";
  if (h < 18) return "pm";
  return "after6";
}

export function typeFlags(busType: string) {
  const t = String(busType || "");
  const nonAc = /non[-\s]?ac/i.test(t);
  return {
    ac: !nonAc && /\ba\/?c\b|air[\s-]?cond/i.test(t),
    nonac: nonAc,
    seater: /seater/i.test(t),
    sleeper: /sleeper/i.test(t),
  };
}

export function busTags(bus: Bus) {
  const flags = typeFlags(bus.busType);
  const tags: { id: string; label: string }[] = [];
  if (bus.isNew) tags.push({ id: "new", label: "New" });
  if (flags.ac) tags.push({ id: "ac", label: "AC" });
  if (flags.sleeper) tags.push({ id: "sleeper", label: "Sleeper" });
  else if (flags.seater) tags.push({ id: "seater", label: "Seater" });
  return tags;
}

export function matchesTypeFilters(bus: Bus, selected: TypeFilter[]) {
  if (!selected.length) return true;
  const f = typeFlags(bus.busType);
  return selected.every((id) => f[id]);
}

export function sortBuses(list: Bus[], sort: BusSort) {
  const rows = [...list];
  rows.sort((a, b) => {
    if (sort === "fastest") return durationMinutes(a) - durationMinutes(b) || a.price - b.price;
    if (sort === "departure") return (a.depart || "").localeCompare(b.depart || "") || a.price - b.price;
    if (sort === "seats") return (b.seatsLeft || 0) - (a.seatsLeft || 0) || a.price - b.price;
    return a.price - b.price;
  });
  return rows;
}
