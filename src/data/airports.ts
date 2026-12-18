import { flightAirports, flightAirportCodes } from "./flightAirports.js";

export type Airport = {
  code: string;
  name: string;
  city: string;
  country: string;
  aliases?: string[];
};

export const airports: Airport[] = flightAirports as Airport[];

export { flightAirportCodes as airportCodes };

/** Display label: `Mumbai (BOM)` */
export function airportLabel(airport: Airport): string {
  return `${airport.city} (${airport.code})`;
}

/** Longer label for suggestion rows. */
export function airportDetail(airport: Airport): string {
  return `${airport.name} · ${airport.country}`;
}

export function findAirportByCode(code: string): Airport | undefined {
  const c = String(code || "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 3);
  return airports.find((a) => a.code === c);
}

/**
 * Resolve typed text (IATA, city, or airport name) to a catalog airport.
 * Exact code wins, then exact city, then startsWith / includes matches.
 */
export function resolveAirport(input: string): Airport | null {
  const raw = input.trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  const code = raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);

  if (code.length === 3 && /^[A-Z]{3}$/.test(code)) {
    const byCode = airports.find((a) => a.code === code);
    if (byCode) return byCode;
  }

  const exactCity = airports.find((a) => a.city.toLowerCase() === lower);
  if (exactCity) return exactCity;

  const exactAlias = airports.find((a) =>
    (a.aliases || []).some((alias) => alias.toLowerCase() === lower),
  );
  if (exactAlias) return exactAlias;

  const exactName = airports.find((a) => a.name.toLowerCase() === lower);
  if (exactName) return exactName;

  const labelMatch = airports.find((a) => airportLabel(a).toLowerCase() === lower);
  if (labelMatch) return labelMatch;

  return (
    airports.find((a) => a.city.toLowerCase().startsWith(lower)) ||
    airports.find((a) => (a.aliases || []).some((alias) => alias.toLowerCase().startsWith(lower))) ||
    airports.find((a) => a.name.toLowerCase().startsWith(lower)) ||
    airports.find((a) => a.city.toLowerCase().includes(lower)) ||
    airports.find((a) => (a.aliases || []).some((alias) => alias.toLowerCase().includes(lower))) ||
    airports.find((a) => a.name.toLowerCase().includes(lower)) ||
    null
  );
}

function scoreAirport(airport: Airport, q: string): number {
  const code = airport.code.toLowerCase();
  const city = airport.city.toLowerCase();
  const name = airport.name.toLowerCase();
  const country = airport.country.toLowerCase();
  const label = airportLabel(airport).toLowerCase();
  const aliases = (airport.aliases || []).map((a) => a.toLowerCase());

  if (code === q) return 100;
  if (city === q) return 90;
  if (aliases.includes(q)) return 88;
  if (label === q) return 85;
  if (code.startsWith(q)) return 80;
  if (city.startsWith(q)) return 70;
  if (aliases.some((a) => a.startsWith(q))) return 68;
  if (name.startsWith(q)) return 60;
  if (city.includes(q)) return 50;
  if (aliases.some((a) => a.includes(q))) return 48;
  if (name.includes(q)) return 40;
  if (country.startsWith(q)) return 30;
  if (country.includes(q)) return 20;
  if (`${code} ${city} ${name} ${country} ${aliases.join(" ")}`.includes(q)) return 10;
  return 0;
}

/** Ranked typeahead matches for IATA / city / airport name / country. */
export function searchAirports(query: string, limit = 12): Airport[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return airports.slice(0, limit);
  }
  return airports
    .map((a) => ({ a, s: scoreAirport(a, q) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s || x.a.city.localeCompare(y.a.city))
    .slice(0, limit)
    .map((x) => x.a);
}

export function airportCityName(code: string): string {
  return findAirportByCode(code)?.city ?? code;
}
