/**
 * Pay2All bus search / seat layout / book (server-only).
 * Customer responses must never mention Pay2All, UAT, wallet, or raw provider errors.
 */

import {
  PAY2ALL_ENDPOINTS,
  pay2allBusMode,
  pay2allConfigured,
  pay2allRequest,
  stripPay2allWalletSecrets,
} from "./pay2all.js";

/** Use a provider HTTPS photo only — never a shared stock bus photo. */
function pickProviderBusImage(row) {
  const candidates = [
    row?.image,
    row?.imageUrl,
    row?.image_url,
    row?.logo,
    row?.operatorLogo,
    row?.operator_logo,
    row?.operatorImage,
    row?.operator_image,
  ];
  for (const raw of candidates) {
    const u = String(raw || "").trim();
    if (!/^https:\/\//i.test(u)) continue;
    if (/pay2all/i.test(u)) continue;
    return u.slice(0, 500);
  }
  return "";
}

const CITY_SEARCH = {
  DEL: "delhi",
  BOM: "mumbai",
  PNQ: "pune",
  BLR: "bangalore bengaluru",
  MAA: "chennai",
  HYD: "hyderabad",
  JAI: "jaipur",
  AMD: "ahmedabad",
  GOI: "goa",
  LKO: "lucknow",
  CCU: "kolkata",
  NAG: "nagpur",
};

const cityIdCache = new Map();

/** Strip provider vocabulary before any bus API JSON reaches the browser. */
export function customerBusMessage(raw) {
  const s = String(raw || "").trim();
  if (!s) return "Buses · Pi Payment Only";
  if (/pay2all|uat\b|sandbox|mock|wallet|subscription|api\s*token|bearer|inactive/i.test(s)) {
    return "Bus service is temporarily unavailable.";
  }
  if (/invalid|denied|forbidden|unauthorized|not\s+found|failed|error/i.test(s)) {
    return "Bus service is temporarily unavailable.";
  }
  if (/^buses\s+for\s+\d{4}-\d{2}-\d{2}/i.test(s)) return s.slice(0, 120);
  if (/bus(es)?\s+found|pi\s+payment/i.test(s)) return s.slice(0, 120);
  return "Buses · Pi Payment Only";
}

function parseTime(value) {
  if (!value) return "--:--";
  const s = String(value);
  const hm = s.match(/^(\d{1,2}):(\d{2})/);
  if (hm) return `${hm[1].padStart(2, "0")}:${hm[2]}`;
  const iso = s.match(/T(\d{2}:\d{2})/);
  if (iso) return iso[1];
  return "--:--";
}

function formatDurationMin(mins) {
  const n = Number(mins);
  if (!Number.isFinite(n) || n <= 0) return "";
  const h = Math.floor(n / 60);
  const m = Math.round(n % 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

function toMinutes(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return -1;
  return Number(m[1]) * 60 + Number(m[2]);
}

function parseDurationMinutes(row) {
  const n = Number(row?.durationMin ?? row?.duration_min);
  if (Number.isFinite(n) && n > 0) return Math.round(n);
  const raw = row?.duration;
  if (typeof raw === "number" && raw > 0) return Math.round(raw);
  const s = String(raw || "");
  const hm = s.match(/(\d+)\s*h(?:ours?)?\s*(\d+)?/i);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] || 0);
  const min = s.match(/(\d+)\s*m/i);
  if (min) return Number(min[1]);
  return 0;
}

function overnightDays(depart, arrive, durationMin) {
  const dep = toMinutes(depart);
  if (Number.isFinite(durationMin) && durationMin > 0 && dep >= 0) {
    return Math.max(0, Math.floor((dep + durationMin) / (24 * 60)));
  }
  const arr = toMinutes(arrive);
  if (dep >= 0 && arr >= 0 && arr < dep) return 1;
  return 0;
}

function mapPoints(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((p) => ({
      id: String(p?.id || p?.pointId || "").slice(0, 32),
      name: String(p?.name || p?.location || "").slice(0, 120),
      time: parseTime(p?.time || p?.timeStr),
    }))
    .filter((p) => p.name);
}

function sanitizePolicy(raw) {
  const s = String(raw || "").replace(/\s+/g, " ").trim().slice(0, 800);
  if (!s) return "";
  if (/pay2all|uat\b|wallet|subscription/i.test(s)) return "";
  return s;
}

/** Only attach rating/reviews when the provider actually sent them. */
function liveReviews(row) {
  const rating = Number(row?.rating ?? row?.ratings ?? row?.operatorRating);
  const reviewCount = Math.max(
    0,
    Number(row?.reviewCount ?? row?.review_count ?? row?.totalReviews ?? row?.reviewsCount) || 0,
  );
  const reviews = Array.isArray(row?.reviews)
    ? row.reviews
        .map((r) => String(r?.text || r?.comment || r || "").replace(/\s+/g, " ").trim().slice(0, 280))
        .filter((t) => t && !/pay2all/i.test(t))
        .slice(0, 5)
        .map((text) => ({ text }))
    : [];
  const hasRating = Number.isFinite(rating) && rating > 0 && rating <= 5;
  if (!hasRating && !reviewCount && !reviews.length) return {};
  return {
    ...(hasRating ? { rating: Math.round(rating * 10) / 10 } : {}),
    ...(reviewCount ? { reviewCount } : {}),
    ...(reviews.length ? { reviews } : {}),
  };
}

function tripSlug(tripId) {
  return String(tripId || "trip")
    .replace(/[^a-zA-Z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 48);
}

function liveProductId(fareInr, tripId) {
  const fare = Math.max(1, Math.round(Number(fareInr) || 0));
  return `bl-${fare}-${tripSlug(tripId)}`;
}

function pickCityMatch(cities, code) {
  const list = Array.isArray(cities) ? cities : [];
  const name = (CITY_SEARCH[code] || code).toLowerCase().split(/\s+/)[0];
  let best =
    list.find((c) => String(c.name || "").toLowerCase().includes(name)) ||
    list.find((c) => String(c.name || "").toLowerCase().startsWith(name.slice(0, 3))) ||
    list[0];
  return best?.id != null ? String(best.id) : "";
}

export async function resolvePay2allCityId(code, { fetchImpl } = {}) {
  const c = String(code || "")
    .trim()
    .toUpperCase()
    .slice(0, 3);
  if (cityIdCache.has(c)) return cityIdCache.get(c);
  const q = (CITY_SEARCH[c] || c).split(/\s+/)[0];
  if (!pay2allConfigured()) return "";
  try {
    const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BUSES_CITIES, {
      query: { q },
      mode: pay2allBusMode(),
      fetchImpl,
    });
    const cities = envelope?.data?.cities;
    const id = pickCityMatch(cities, c);
    if (id) cityIdCache.set(c, id);
    return id || "";
  } catch {
    return "";
  }
}

/** Admin / server: list Pay2All city ids for our menu codes. */
export async function listPay2allBusCitiesCatalog({ fetchImpl } = {}) {
  const out = [];
  for (const code of Object.keys(CITY_SEARCH)) {
    const id = await resolvePay2allCityId(code, { fetchImpl });
    out.push({ code, name: CITY_SEARCH[code]?.split(/\s+/)[0] || code, liveCityId: id || null });
  }
  return out;
}

function mapPay2allBusRow(row, i, { from, to }) {
  const tripId = String(row.id || row.trip_id || row.tripId || `trip-${i}`).slice(0, 80);
  const fare = Math.round(
    Number(row.fareMin ?? row.fare_min ?? row.price ?? row.fare ?? 0) || 0,
  );
  const fareMax = Math.round(Number(row.fareMax ?? row.fare_max ?? fare) || fare);
  const price = fare > 0 ? fare : fareMax;
  const operator = String(row.operator || row.travels || "Bus operator").slice(0, 80);
  const busType = String(row.busType || row.bus_type || "AC").slice(0, 60);
  const seatsLeft = Math.max(
    0,
    Number(row.seatsAvailable ?? row.seats_available ?? row.availableSeats ?? 0) || 0,
  );
  const durationMin = parseDurationMinutes(row);
  const depart = parseTime(row.departure ?? row.depart ?? row.departureTime);
  const arrive = parseTime(row.arrival ?? row.arrive ?? row.arrivalTime);
  const singleSeats = Math.max(
    0,
    Number(row.singleSeats ?? row.single_seats ?? row.singleSeatCount ?? 0) || 0,
  );
  const amenities = Array.isArray(row.amenities)
    ? row.amenities.slice(0, 12).map((a) => String(a).slice(0, 40)).filter(Boolean)
    : [];
  const policy = sanitizePolicy(
    row.cancellationPolicy || row.cancellation_policy || row.policy || row.policies,
  );
  return {
    id: liveProductId(price, tripId),
    operator,
    busNo: String(row.busNo || row.bus_no || "").slice(0, 24) || `Trip ${i + 1}`,
    from,
    to,
    depart,
    arrive,
    duration: formatDurationMin(durationMin) || formatDurationMin(row.duration) || "",
    durationMin,
    overnightDays: overnightDays(depart, arrive, durationMin),
    busType,
    seatsLeft,
    ...(singleSeats ? { singleSeats } : {}),
    ...(row.isNew || row.new || row.is_new ? { isNew: true } : {}),
    price,
    ...liveReviews(row),
    amenities,
    ...(policy ? { policy } : {}),
    boardingPoints: mapPoints(row.boardingPoints || row.boarding_points),
    droppingPoints: mapPoints(row.droppingPoints || row.dropping_points),
    image: pickProviderBusImage(row),
    live: true,
    tripId,
  };
}

function isBusAccessBlocked(err, envelopeMessage = "") {
  const status = Number(err?.httpStatus || err?.status || 0);
  const msg = String(err?.message || envelopeMessage || "").toLowerCase();
  if (status === 403 || status === 401) return true;
  return /subscription|inactive\s+api\s+token|not\s+subscribed|invalid\s+or\s+inactive/i.test(msg);
}

/**
 * Live bus search. Never throws to callers — returns { blocked: true } or buses[].
 */
export async function searchPay2allBuses(
  { from, to, date, passengers = 1 },
  { fetchImpl } = {},
) {
  const origin = String(from || "DEL")
    .trim()
    .toUpperCase()
    .slice(0, 3);
  const dest = String(to || "BOM")
    .trim()
    .toUpperCase()
    .slice(0, 3);
  const pax = Math.min(6, Math.max(1, Number(passengers) || 1));
  const travelDate =
    String(date || "").slice(0, 10) ||
    new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const mode = pay2allBusMode();

  if (!pay2allConfigured()) {
    return { blocked: true, reason: "off" };
  }
  if (origin === dest) {
    return {
      source: "error",
      message: "Choose different From and To cities.",
      piRate: "1 Pi = $314159",
      buses: [],
    };
  }

  const sourceId = await resolvePay2allCityId(origin, { fetchImpl });
  const destId = await resolvePay2allCityId(dest, { fetchImpl });
  if (!sourceId || !destId) {
    return { blocked: true, reason: "city" };
  }

  try {
    const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BUSES_SEARCH, {
      method: "POST",
      body: {
        source_id: sourceId,
        destination_id: destId,
        date: travelDate,
        mode,
      },
      mode,
      fetchImpl,
    });
    const providerMessage = String(envelope?.message || "").slice(0, 300);
    const statusId = Number(envelope?.status_id);
    if (statusId === 2 || isBusAccessBlocked(null, providerMessage)) {
      return { blocked: true, reason: "subscription", adminDetail: providerMessage };
    }
    const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
    const rows = Array.isArray(data.results)
      ? data.results
      : Array.isArray(data.buses)
        ? data.buses
        : [];
    const buses = rows
      .map((row, i) => mapPay2allBusRow(row, i, { from: origin, to: dest }))
      .filter((b) => b.price > 0 && b.seatsLeft >= pax)
      .slice(0, 40);

    if (!buses.length) {
      return { blocked: true, reason: "empty", adminDetail: providerMessage };
    }

    const msg = customerBusMessage(
      travelDate ? `Buses for ${travelDate} · Pi Payment Only` : "Buses · Pi Payment Only",
    );
    return {
      source: "live",
      message: msg,
      piRate: "1 Pi = $314159",
      from: origin,
      to: dest,
      date: travelDate,
      passengers: pax,
      buses,
    };
  } catch (err) {
    if (isBusAccessBlocked(err)) {
      return {
        blocked: true,
        reason: "subscription",
        adminDetail: String(err?.message || "").slice(0, 200),
      };
    }
    return { blocked: true, reason: "error", adminDetail: String(err?.message || "").slice(0, 200) };
  }
}

export async function fetchPay2allBusSeatLayout(tripId, { fetchImpl } = {}) {
  const id = String(tripId || "").trim();
  if (!id || !pay2allConfigured()) {
    const err = new Error("Bus service is temporarily unavailable.");
    err.status = 503;
    throw err;
  }
  const mode = pay2allBusMode();
  try {
    const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BUSES_SEAT_LAYOUT, {
      method: "POST",
      body: { id, mode },
      mode,
      fetchImpl,
    });
    const statusId = Number(envelope?.status_id);
    const providerMessage = String(envelope?.message || "");
    if (statusId === 2 || isBusAccessBlocked(null, providerMessage)) {
      const err = new Error("Bus service is temporarily unavailable.");
      err.status = 503;
      err.adminDetail = providerMessage;
      throw err;
    }
    const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
    const seats = (Array.isArray(data.seats) ? data.seats : [])
      .map((s) => ({
        no: String(s.no || s.seat || "").slice(0, 12),
        fare: Math.round(Number(s.fare ?? s.price ?? 0) || 0),
        available: s.available !== false && s.available !== 0,
        ladies: Boolean(s.ladies),
        sleeper: Boolean(s.sleeper),
      }))
      .filter((s) => s.no);
    const boardingPoints = (Array.isArray(data.boardingPoints) ? data.boardingPoints : []).map(
      (p) => ({
        id: String(p.id || "").slice(0, 32),
        name: String(p.name || "").slice(0, 120),
        time: parseTime(p.time),
      }),
    );
    const droppingPoints = (Array.isArray(data.droppingPoints) ? data.droppingPoints : []).map(
      (p) => ({
        id: String(p.id || "").slice(0, 32),
        name: String(p.name || "").slice(0, 120),
        time: parseTime(p.time),
      }),
    );
    return {
      seats,
      boardingPoints,
      droppingPoints,
    };
  } catch (err) {
    if (err?.adminDetail) throw err;
    const wrap = new Error("Bus service is temporarily unavailable.");
    wrap.status = 503;
    wrap.adminDetail = String(err?.message || "").slice(0, 200);
    throw wrap;
  }
}

/**
 * Book bus on Pay2All (admin-only after Pi approve). Throws with adminDetail on failure.
 */
export async function pay2allBookBus(
  {
    tripId,
    boardingId,
    droppingId,
    email,
    mobile,
    passengers,
    clientId,
  },
  { fetchImpl } = {},
) {
  const mode = pay2allBusMode();
  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BUSES_BOOK, {
    method: "POST",
    body: {
      trip_id: String(tripId),
      boarding_id: String(boardingId),
      dropping_id: String(droppingId),
      email: String(email).slice(0, 160),
      mobile: String(mobile).slice(0, 20),
      passengers,
      client_id: String(clientId).slice(0, 64),
      mode,
    },
    mode,
    fetchImpl,
  });
  return stripPay2allWalletSecrets(envelope);
}