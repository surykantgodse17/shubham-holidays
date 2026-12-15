/**
 * Flight search via provider API — maps docs response defensively.
 * Docs: POST https://pay2all.in/api/v1/flights/search
 * Never logs the API token. Never returns wallet balance.
 * Customer JSON must never mention the provider name, UAT, or wallet.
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

/** Strip provider vocabulary before any flight API JSON reaches the browser. */
export function customerFlightMessage(raw) {
  const s = String(raw || "").trim();
  if (!s) return "Flights · Pi Payment Only";
  if (/pay2all|uat\b|sandbox|mock|wallet|subscription|api\s*token|bearer|inactive/i.test(s)) {
    return "Flight search is temporarily unavailable.";
  }
  if (/invalid|denied|forbidden|unauthorized|not\s+found|failed|error/i.test(s)) {
    return "Flight search is temporarily unavailable.";
  }
  if (/\d+\s*flight/i.test(s) || /live\s+flight|pi\s+payment/i.test(s)) return s.slice(0, 160);
  return "Flights · Pi Payment Only";
}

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

function airlineCodeOf(row, airline, flightNo) {
  const code = String(row?.airlineCode || row?.AirlineCode || "").slice(0, 8);
  if (code) return code;
  const fromFlight = String(flightNo || "").match(/^([A-Z0-9]{1,3})\s/i);
  if (fromFlight) return fromFlight[1].toUpperCase();
  return String(airline || "XX")
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Build labelled sample results for the searched route (provider failure).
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
    const fareName = i === 0 ? "Saver" : i === 1 ? "Flexi" : "Standard";
    return {
      id: `sample-${origin}-${dest}-${i + 1}`,
      airline: a.airline,
      airlineCode: a.code,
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
      fareName,
      fareOptions: [
        {
          id: `sample-${origin}-${dest}-${i + 1}-a`,
          fareName,
          price,
          resultIndex: `SAMPLE-${i + 1}`,
          refundable: i === 1,
          seatsLeft: 9 - i,
        },
        {
          id: `sample-${origin}-${dest}-${i + 1}-b`,
          fareName: "Flexi",
          price: price + 800,
          resultIndex: `SAMPLE-${i + 1}-FLEX`,
          refundable: true,
          seatsLeft: 5,
        },
      ],
    };
  });
  return {
    source: "sample",
    message: "Sample fares — labelled until live flight search is available.",
    piRate: "1 Pi = $314159",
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
  const flightNo = String(
    row?.flightNo || row?.FlightNumber || row?.flight_number || `${airlineCodeOf(row, airline, "")} ${index + 1}`,
  ).slice(0, 40);
  const code = airlineCodeOf(row, airline, flightNo);
  const durationMin = Number(row?.durationMin ?? row?.duration_min ?? row?.Duration);
  const duration =
    formatDurationMin(durationMin) ||
    String(row?.duration || row?.DurationReadable || "").slice(0, 40);
  const stops = Math.max(0, Number(row?.stops ?? row?.StopCount ?? row?.stopCount) || 0);
  const unitPrice = pickPrice(row);
  const price = unitPrice * Math.max(1, Number(adults) || 1) || unitPrice;
  const cabin = cabinLabel(row?.cabin_class || row?.cabinClass || row?.CabinClass || "Economy");
  const depart = parseTime(row?.depTime || row?.departure || row?.DepTime || row?.DepartureTime);
  const arrive = parseTime(row?.arrTime || row?.arrival || row?.ArrTime || row?.ArrivalTime);
  const resultIndex = String(row?.resultIndex || row?.result_index || row?.ResultIndex || "").slice(
    0,
    80,
  );
  const traceId = String(row?.traceId || row?.trace_id || row?.TraceId || "").slice(0, 80);
  const fareName = String(row?.fareName || row?.FareName || row?.cabinClass || "Fare").slice(0, 40);
  const refundable = Boolean(row?.refundable ?? row?.Refundable);
  const seatsLeft = Number(row?.seatsLeft ?? row?.SeatsLeft);
  const id = resultIndex || `flt-${origin}-${dest}-${index}`;

  return {
    id,
    airline: airline || code || "Airline",
    airlineCode: code,
    flightNo,
    from: origin,
    to: dest,
    depart,
    arrive,
    duration: duration || formatDurationMin(135),
    stops,
    price,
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
    fareName,
    refundable,
    seatsLeft: Number.isFinite(seatsLeft) ? seatsLeft : null,
  };
}

/** Group same flight legs into one card with multiple fare options. */
function groupFlightsByLeg(rows) {
  const map = new Map();
  for (const f of rows) {
    const key = `${f.airlineCode}|${f.flightNo}|${f.from}|${f.to}|${f.depart}|${f.arrive}|${f.stops}`;
    const fare = {
      id: f.id,
      fareName: f.fareName || "Fare",
      price: f.price,
      resultIndex: f.resultIndex || f.id,
      refundable: Boolean(f.refundable),
      seatsLeft: f.seatsLeft,
      cabin: f.cabin,
      baggage: f.baggage,
    };
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        ...f,
        fareOptions: [fare],
      });
      continue;
    }
    existing.fareOptions.push(fare);
    if (f.price < existing.price) {
      existing.price = f.price;
      existing.id = f.id;
      existing.resultIndex = f.resultIndex;
      existing.fareName = f.fareName;
      existing.baggage = f.baggage;
      existing.cabin = f.cabin;
    }
  }
  return [...map.values()]
    .map((f) => {
      const opts = [...(f.fareOptions || [])].sort((a, b) => a.price - b.price);
      return {
        ...f,
        fareOptions: opts,
        price: opts[0]?.price ?? f.price,
        fareName: opts[0]?.fareName || f.fareName,
        resultIndex: opts[0]?.resultIndex || f.resultIndex,
        id: opts[0]?.id || f.id,
      };
    })
    .sort((a, b) => a.price - b.price)
    .slice(0, 80);
}

function customerSafeResult(payload) {
  const { provider: _p, pay2allStatusId: _s, ...rest } = payload;
  return {
    ...rest,
    message: customerFlightMessage(rest.message),
  };
}

/**
 * Search flights. On 403 / missing subscription → labelled sample results.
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
  const mode = String(opts.mode || pay2allFlightMode()).toUpperCase() === "UAT" ? "UAT" : "LIVE";

  if (!pay2allConfigured()) {
    return customerSafeResult({
      ...buildSampleFlightResults({ from, to, date, cabinClass, adults }),
      message: "Sample fares — labelled until live flight search is available.",
    });
  }

  if (from === to) {
    return customerSafeResult({
      source: "error",
      message: "From and To airports must be different.",
      piRate: "1 Pi = $314159",
      mode,
      flights: [],
    });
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
    const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.FLIGHTS_SEARCH, {
      method: "POST",
      body,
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
    if (
      statusId === 2 ||
      /subscription\s+required|not\s+subscribed|inactive\s+api\s+token/i.test(providerMessage)
    ) {
      return customerSafeResult({
        ...buildSampleFlightResults({ from, to, date: body.depart_date, cabinClass, adults }),
        message: "Sample fares — labelled until live flight search is available.",
        mode,
      });
    }

    const mapped = rows
      .map((row, i) => mapPay2allFlightRow(row, i, { from, to, adults }))
      .filter((f) => f.from && f.to && f.price > 0)
      // Provider rows sometimes carry odd airport codes; keep only the searched route.
      .filter((f) => f.from === from && f.to === to);
    const flights = groupFlightsByLeg(mapped);

    if (!flights.length) {
      return customerSafeResult({
        ...buildSampleFlightResults({ from, to, date: body.depart_date, cabinClass, adults }),
        message: "No live fares returned. Showing labelled sample results.",
        mode,
      });
    }

    return customerSafeResult({
      source: "live",
      message: `${flights.length} flight${flights.length === 1 ? "" : "s"} found.`,
      piRate: "1 Pi = $314159",
      mode,
      subscriptionRequired: false,
      traceId: String(data.traceId || data.trace_id || "").slice(0, 80),
      flights,
    });
  } catch (err) {
    if (isSubscriptionBlocked(err) || Number(err?.status) === 503) {
      return customerSafeResult({
        ...buildSampleFlightResults({ from, to, date: body.depart_date, cabinClass, adults }),
        mode,
      });
    }
    return customerSafeResult({
      ...buildSampleFlightResults({ from, to, date: body.depart_date, cabinClass, adults }),
      message:
        "Flight search is temporarily unavailable. Showing labelled sample fares so you can still try the booking flow.",
      mode,
    });
  }
}
