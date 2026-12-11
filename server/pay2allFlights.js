/**
 * Pay2All flight search — maps docs response defensively.
 * Docs: https://pay2all.in/developers#flights
 *   POST https://pay2all.in/api/v1/flights/search
 *   UAT/LIVE share that base URL; toggle with body/query/header mode=UAT|LIVE.
 * Never logs the API token. Never returns Pay2All wallet balance.
 */

import {
  PAY2ALL_ENDPOINTS,
  pay2allConfigured,
  pay2allFlightMode,
  pay2allRequest,
} from "./pay2all.js";

const CABIN_MAP = {
  economy: "Economy",
  premiumeconomy: "Premium Economy",
  "premium economy": "Premium Economy",
  business: "Business",
  first: "First",
};

const SAMPLE_AIRLINES = [
  { airline: "IndiGo", code: "6E", base: 4200 },
  { airline: "Air India", code: "AI", base: 5100 },
  { airline: "Akasa Air", code: "QP", base: 4550 },
];

export function normalizeCabinClass(raw) {
  const key = String(raw || "Economy")
    .trim()
    .replace(/[_\s-]+/g, "")
    .toLowerCase();
  if (key === "premiumeconomy") return "PremiumEconomy";
  if (key === "business") return "Business";
  if (key === "first") return "First";
  return "Economy";
}

function cabinLabel(apiCabin) {
  const key = String(apiCabin || "Economy")
    .trim()
    .toLowerCase()
    .replace(/[_\-]+/g, " ");
  return CABIN_MAP[key.replace(/\s+/g, "")] || CABIN_MAP[key] || "Economy";
}

function parseTime(value) {
  if (!value) return "--:--";
  const s = String(value);
  const iso = s.match(/T(\d{2}:\d{2})/);
  if (iso) return iso[1];
  const hm = s.match(/^(\d{1,2}):(\d{2})/);
  if (hm) return `${hm[1].padStart(2, "0")}:${hm[2]}`;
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

function pickPrice(row) {
  const candidates = [
    row?.price,
    row?.totalFare,
    row?.total_fare,
    row?.fare,
    row?.amount,
    row?.OfferPrice?.PublishedFare,
    row?.Fare?.PublishedFare,
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  return 0;
}

function isSubscriptionBlocked(err) {
  const status = Number(err?.httpStatus || err?.status || 0);
  const msg = String(err?.message || err?.pay2all?.message || "").toLowerCase();
  if (status === 403) return true;
  return /subscription\s+required|flights?\s+subscription|not\s+subscribed/i.test(msg);
}

/**
 * Build labelled sample results for the searched route (403 / no subscription).
 */
export function buildSampleFlightResults({ from, to, date, cabinClass, adults }) {
  const origin = String(from || "DEL").toUpperCase();
  const dest = String(to || "BOM").toUpperCase();
  const departDate = String(date || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
  const cabin = cabinLabel(cabinClass);
  const pax = Math.min(6, Math.max(1, Number(adults) || 1));
  const flights = SAMPLE_AIRLINES.map((a, i) => {
    const depH = 6 + i * 3;
    const durMin = 120 + i * 25;
    const arrH = depH + Math.floor(durMin / 60);
    const arrM = durMin % 60;
    const price = (a.base + i * 450) * pax;
    const flightNo = `${a.code} ${2000 + i * 17}`;
    return {
      id: `sample-${origin}-${dest}-${i + 1}`,
      airline: a.airline,
      flightNo,
      from: origin,
      to: dest,
      depart: `${String(depH).padStart(2, "0")}:10`,
      arrive: `${String(arrH).padStart(2, "0")}:${String(arrM).padStart(2, "0")}`,
      duration: formatDurationMin(durMin),
      stops: i === 2 ? 1 : 0,
      price,
      cabin,
      baggage: {
        cabin: "7 kg cabin bag",
        checked: "15 kg checked baggage",
      },
      segments: [
        {
          from: origin,
          to: dest,
          depart: `${String(depH).padStart(2, "0")}:10`,
          arrive: `${String(arrH).padStart(2, "0")}:${String(arrM).padStart(2, "0")}`,
          flightNo,
          duration: formatDurationMin(durMin),
        },
      ],
      sample: true,
      resultIndex: `SAMPLE-${i + 1}`,
      traceId: "SAMPLE",
      departDate,
    };
  });
  return {
    source: "sample",
    message:
      "Sample fares (Pay2All test/UAT flight search unavailable). Real Test mode fares appear once the Flight Booking API is enabled for this token.",
    piRate: "1 Pi = $314159",
    provider: "pay2all",
    mode: pay2allFlightMode(),
    subscriptionRequired: true,
    flights,
  };
}

function mapPay2allFlightRow(row, index, { from, to, adults }) {
  const origin = String(row?.origin || row?.from || row?.Origin || from || "").toUpperCase();
  const dest = String(
    row?.destination || row?.to || row?.Destination || to || "",
  ).toUpperCase();
  const airline = String(row?.airline || row?.AirlineName || row?.airlineName || "Airline").slice(
    0,
    80,
  );
  const code = String(row?.airlineCode || row?.AirlineCode || "").slice(0, 8);
  const flightNo = String(
    row?.flightNo || row?.FlightNumber || row?.flight_number || `${code || "XX"} ${index + 1}`,
  ).slice(0, 40);
  const durationMin = Number(row?.durationMin ?? row?.duration_min ?? row?.Duration);
  const duration =
    formatDurationMin(durationMin) ||
    String(row?.duration || row?.DurationReadable || "").slice(0, 40);
  const stops = Math.max(0, Number(row?.stops ?? row?.StopCount ?? row?.stopCount) || 0);
  const price = pickPrice(row);
  const cabin = cabinLabel(row?.cabin_class || row?.cabinClass || row?.CabinClass || "Economy");
  const depart = parseTime(row?.depTime || row?.departure || row?.DepTime || row?.DepartureTime);
  const arrive = parseTime(row?.arrTime || row?.arrival || row?.ArrTime || row?.ArrivalTime);
  const resultIndex = String(row?.resultIndex || row?.result_index || row?.ResultIndex || "").slice(
    0,
    80,
  );
  const traceId = String(row?.traceId || row?.trace_id || row?.TraceId || "").slice(0, 80);
  const id = resultIndex || `p2a-${origin}-${dest}-${index}`;

  return {
    id,
    airline: airline || code || "Airline",
    flightNo,
    from: origin,
    to: dest,
    depart,
    arrive,
    duration: duration || formatDurationMin(135),
    stops,
    price: price * Math.max(1, Number(adults) || 1) || price,
    cabin,
    baggage: {
      cabin: String(row?.cabinBaggage || row?.CabinBaggage || "7 kg cabin bag").slice(0, 80),
      checked: String(row?.checkinBaggage || row?.CheckinBaggage || "15 kg checked baggage").slice(
        0,
        80,
      ),
    },
    segments: [
      {
        from: origin,
        to: dest,
        depart,
        arrive,
        flightNo,
        duration: duration || "",
      },
    ],
    resultIndex,
    traceId,
    sample: false,
  };
}

/**
 * Search Pay2All flights (docs: POST /api/v1/flights/search).
 * Same base URL for UAT + LIVE; mode via body, X-Mode header, and ?mode=.
 * UAT = sandbox test fares (no wallet debit). Sample fallback only when the API fails.
 * Does not call book/ticket endpoints.
 */
export async function searchPay2allFlights(opts, { fetchImpl } = {}) {
  const from = String(opts.from || "DEL").toUpperCase().slice(0, 3);
  const to = String(opts.to || "BOM").toUpperCase().slice(0, 3);
  const date = String(opts.date || opts.depart_date || "").slice(0, 10);
  const returnDate = String(opts.returnDate || opts.return_date || "").slice(0, 10);
  const adults = Math.min(6, Math.max(1, Number(opts.adults) || 1));
  const children = Math.min(4, Math.max(0, Number(opts.children) || 0));
  const infants = Math.min(2, Math.max(0, Number(opts.infants) || 0));
  const cabinClass = normalizeCabinClass(opts.cabinClass || opts.cabin_class);
  // Flights default to UAT (test API). Set PAY2ALL_FLIGHT_MODE=LIVE for live GDS.
  const mode = String(opts.mode || pay2allFlightMode()).toUpperCase() === "LIVE" ? "LIVE" : "UAT";
  const isTest = mode === "UAT";

  if (!pay2allConfigured()) {
    return {
      ...buildSampleFlightResults({ from, to, date, cabinClass, adults }),
      message:
        "Sample fares (PAY2ALL_API_TOKEN not configured). Test mode needs the token plus Flight Booking API access on Pay2All.",
      mode,
    };
  }

  if (from === to) {
    return {
      source: "error",
      message: "From and To airports must be different.",
      piRate: "1 Pi = $314159",
      provider: "pay2all",
      mode,
      flights: [],
    };
  }

  const body = {
    origin: from,
    destination: to,
    depart_date: date || new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10),
    adults,
    children,
    infants,
    cabin_class: cabinClass,
    mode,
  };
  if (returnDate) body.return_date = returnDate;

  try {
    // Docs: mode via JSON body (recommended), ?mode=, and/or X-Mode header.
    const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.FLIGHTS_SEARCH, {
      method: "POST",
      body,
      query: { mode },
      mode,
      fetchImpl,
    });
    const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
    const rows = Array.isArray(data.results)
      ? data.results
      : Array.isArray(data.flights)
        ? data.flights
        : Array.isArray(envelope?.results)
          ? envelope.results
          : [];
    const providerMessage = String(envelope?.message || data?.message || "").slice(0, 240);
    const statusId = Number(envelope?.status_id);
    const apiFailed =
      statusId === 2 ||
      /subscription\s+required|not\s+subscribed|inactive\s+api\s+token|forbidden|unauthorized/i.test(
        providerMessage,
      );

    // Pay2All often returns HTTP 200 with status_id 2 when Flight Booking API is not enabled.
    if (apiFailed) {
      return {
        ...buildSampleFlightResults({ from, to, date: body.depart_date, cabinClass, adults }),
        message: providerMessage
          ? `Sample fares (Pay2All test API: ${providerMessage}).`
          : "Sample fares (Pay2All test/UAT flight search failed). Enable Flight Booking API for this token.",
        mode,
        subscriptionRequired: /subscription|not\s+subscribed/i.test(providerMessage),
        pay2allStatusId: Number.isFinite(statusId) ? statusId : undefined,
        pay2allMessage: providerMessage,
      };
    }

    const flights = rows
      .map((row, i) => mapPay2allFlightRow(row, i, { from, to, adults }))
      .filter((f) => f.from && f.to && f.price > 0)
      .slice(0, 30);

    if (!flights.length) {
      // API responded OK but no offers — do not invent Sample rows.
      return {
        source: isTest ? "test" : "live",
        message: providerMessage || "No flights found for this route in Pay2All test/UAT.",
        piRate: "1 Pi = $314159",
        provider: "pay2all",
        mode,
        subscriptionRequired: false,
        pay2allStatusId: Number.isFinite(statusId) ? statusId : undefined,
        pay2allMessage: providerMessage,
        traceId: String(data.traceId || data.trace_id || "").slice(0, 80),
        flights: [],
      };
    }

    return {
      source: isTest ? "test" : "live",
      message: isTest
        ? `Test mode — Pay2All UAT sandbox fares (no wallet debit). ${providerMessage || `${flights.length} flight(s) found.`}`
        : providerMessage || `${flights.length} flight(s) found.`,
      piRate: "1 Pi = $314159",
      provider: "pay2all",
      mode,
      subscriptionRequired: false,
      pay2allStatusId: Number.isFinite(statusId) ? statusId : undefined,
      pay2allMessage: providerMessage,
      traceId: String(data.traceId || data.trace_id || "").slice(0, 80),
      flights,
    };
  } catch (err) {
    const detail = String(err?.message || "").slice(0, 180);
    if (isSubscriptionBlocked(err) || Number(err?.status) === 503) {
      return {
        ...buildSampleFlightResults({ from, to, date: body.depart_date, cabinClass, adults }),
        message: detail
          ? `Sample fares (Pay2All test API: ${detail}).`
          : undefined,
        mode,
        pay2allStatusId: Number(err?.httpStatus || err?.status) || undefined,
        pay2allMessage: detail,
      };
    }
    return {
      ...buildSampleFlightResults({ from, to, date: body.depart_date, cabinClass, adults }),
      message:
        "Sample fares (Pay2All test/UAT flight search temporarily unavailable).",
      mode,
      pay2allMessage: detail,
    };
  }
}
