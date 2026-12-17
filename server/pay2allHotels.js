/**
 * Live hotel INR from the holiday-package list.
 * Docs: GET https://pay2all.in/api/v1/holidays/packages
 *
 * Read-only. Never calls /holidays/packages/{id}/enquiry or any book endpoint.
 * Customer JSON is assembled in travel.js and must not include the provider name.
 */

import {
  PAY2ALL_ENDPOINTS,
  pay2allConfigured,
  pay2allHotelMode,
  pay2allRequest,
} from "./pay2all.js";

/** India hotel cities already on the hotel search form. */
const HOTEL_DESTINATIONS = {
  BOM: { query: "Mumbai", aliases: ["mumbai", "bombay"] },
  DEL: { query: "Delhi", aliases: ["delhi"] },
  BLR: { query: "Bengaluru", aliases: ["bengaluru", "bangalore"] },
  GOI: { query: "Goa", aliases: ["goa"] },
  MAA: { query: "Chennai", aliases: ["chennai", "madras"] },
  CCU: { query: "Kolkata", aliases: ["kolkata", "calcutta"] },
  HYD: { query: "Hyderabad", aliases: ["hyderabad"] },
  PNQ: { query: "Pune", aliases: ["pune"] },
  JAI: { query: "Jaipur", aliases: ["jaipur"] },
  AMD: { query: "Ahmedabad", aliases: ["ahmedabad"] },
  COK: { query: "Kochi", aliases: ["kochi", "cochin", "kerala"] },
  IXC: { query: "Chandigarh", aliases: ["chandigarh"] },
};

const CACHE_MS = 60_000;
const packageCache = new Map();

const PROVIDER_OR_SECRET =
  /pay2all|pay\s*2\s*all|tbo|tektravels|amadeus|uat\b|sandbox|wallet|subscription|api\s*token|bearer|inactive/i;

export function customerHotelMessage(raw, source = "sample") {
  const s = String(raw || "").trim();
  const live = source === "live";
  const err = source === "error";
  const fallback = live
    ? "Live hotel rates · Pi Payment Only"
    : err
      ? "Hotel search is temporarily unavailable."
      : "India hotel sample data. Live rates (when enabled) include operator markup; prices shown in ₹, π, and $.";
  if (!s || PROVIDER_OR_SECRET.test(s)) return fallback;
  if (/invalid|denied|forbidden|unauthorized|not\s+found|failed|error/i.test(s)) return fallback;
  return s.slice(0, 180);
}

function includesAlias(text, alias) {
  const escaped = String(alias).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z])${escaped}(?:[^a-z]|$)`, "i").test(String(text || ""));
}

function rowHaystack(row) {
  const dest = row?.destination;
  const destText =
    typeof dest === "string"
      ? dest
      : dest && typeof dest === "object"
        ? dest.name || dest.city || dest.title || ""
        : "";
  return `${destText} ${row?.title || ""} ${row?.slug || ""} ${row?.name || ""}`;
}

function packagePriceInr(row) {
  const cur = String(row?.currency || "INR").trim().toUpperCase();
  if (cur && cur !== "INR" && cur !== "RS" && cur !== "₹") return 0;
  const candidates = [row?.price_from, row?.priceFrom, row?.price, row?.amount, row?.starting_price];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  return 0;
}

function packageNightsOf(row, fallback) {
  const nights = Number(row?.nights ?? row?.night);
  if (Number.isFinite(nights) && nights > 0) return Math.min(30, Math.max(1, Math.round(nights)));
  const days = Number(row?.days);
  if (Number.isFinite(days) && days >= 2) return Math.min(30, Math.round(days - 1));
  return Math.min(14, Math.max(1, Number(fallback) || 1));
}

function extractPackageRows(envelope) {
  const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const candidates = [data.rows, data.packages, data.results, envelope?.rows, envelope?.packages];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
  }
  return [];
}

/**
 * Pick one package for this city. Nightly INR is price_from ÷ package nights
 * (search nights when the row omits nights). Closest night count wins; ties use
 * the lower price_from.
 */
export function selectLiveHotelNightly(rows, { city, nights } = {}) {
  const code = String(city || "").toUpperCase();
  const spec = HOTEL_DESTINATIONS[code];
  if (!spec || !Array.isArray(rows)) return null;
  const target = Math.min(14, Math.max(1, Number(nights) || 3));
  const matched = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const priceFrom = packagePriceInr(row);
    if (!(priceFrom > 0)) continue;
    if (!spec.aliases.some((alias) => includesAlias(rowHaystack(row), alias))) continue;
    const packageNights = packageNightsOf(row, target);
    matched.push({
      priceFrom,
      packageNights,
      nightlyInr: Math.max(1, Math.round(priceFrom / packageNights)),
      distance: Math.abs(packageNights - target),
    });
  }
  if (!matched.length) return null;
  matched.sort((a, b) => a.distance - b.distance || a.priceFrom - b.priceFrom);
  const best = matched[0];
  return {
    nightlyInr: best.nightlyInr,
    priceFrom: best.priceFrom,
    packageNights: best.packageNights,
  };
}

function fetchWithDeadline(url, init = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  return fetch(url, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

async function readPackages(destination, { mode, fetchImpl }) {
  const key = `${mode}|${destination || "*"}`;
  if (!fetchImpl) {
    const hit = packageCache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;
  }
  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.HOLIDAYS_PACKAGES, {
    method: "GET",
    query: destination ? { destination } : undefined,
    mode,
    fetchImpl: fetchImpl || fetchWithDeadline,
  });
  const statusId = Number(envelope?.status_id);
  if (statusId === 2 || statusId === 3) {
    const err = new Error("holiday packages unavailable");
    err.status = 502;
    throw err;
  }
  const rows = extractPackageRows(envelope);
  if (!fetchImpl) packageCache.set(key, { at: Date.now(), rows });
  return rows;
}

/**
 * Live nightly INR for one India hotel city, or null when the call fails,
 * the token is missing, or no package matches that city.
 * Does not throw.
 */
export async function fetchLiveHotelAnchor({ city, nights, fetchImpl } = {}) {
  if (!pay2allConfigured()) return null;
  const code = String(city || "").toUpperCase();
  const spec = HOTEL_DESTINATIONS[code];
  if (!spec) return null;
  const mode = pay2allHotelMode();
  try {
    const filtered = await readPackages(spec.query, { mode, fetchImpl });
    const direct = selectLiveHotelNightly(filtered, { city: code, nights });
    if (direct) return direct;
    const all = await readPackages("", { mode, fetchImpl });
    return selectLiveHotelNightly(all, { city: code, nights });
  } catch {
    return null;
  }
}
