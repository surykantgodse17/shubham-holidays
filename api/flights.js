import { searchFlights, normalizeAirport } from "../server/travel.js";
import { searchPay2allFlights } from "../server/pay2allFlights.js";
import { pay2allConfigured } from "../server/pay2all.js";
import {
  savePendingClientBooking,
  updateBookingByBookingId,
} from "../server/bookings.js";
import { notifyAdminNewOrder, rechargeNotifyEnvStatus } from "../server/rechargeNotify.js";
import { requireFlightTicketAdmin } from "../server/flightTickets.js";
import { BODY_MAX_DEFAULT, readNodeBodyLimited, readWebBodyLimited } from "../server/httpBody.js";
import {
  rateLimitWeb,
  paymentRateLimitWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
  sameAppOriginWeb,
  requireAppOriginWeb,
  safeApiError,
} from "../server/security.js";

function parseSearchParams(body, url) {
  const from = normalizeAirport(body.from ?? url.searchParams.get("from"), "DEL");
  const to = normalizeAirport(body.to ?? url.searchParams.get("to"), "BOM");
  const date = String(body.date ?? body.depart_date ?? url.searchParams.get("date") ?? "").slice(
    0,
    10,
  );
  const returnDate = String(
    body.returnDate ?? body.return_date ?? url.searchParams.get("returnDate") ?? "",
  ).slice(0, 10);
  const adults = Math.min(
    6,
    Math.max(1, Number(body.adults ?? url.searchParams.get("adults")) || 1),
  );
  const children = Math.min(
    4,
    Math.max(0, Number(body.children ?? url.searchParams.get("children")) || 0),
  );
  const infants = Math.min(
    2,
    Math.max(0, Number(body.infants ?? url.searchParams.get("infants")) || 0),
  );
  const cabinClass = String(
    body.cabinClass ?? body.cabin_class ?? url.searchParams.get("cabinClass") ?? "Economy",
  );
  const provider = String(
    body.provider ?? url.searchParams.get("provider") ?? "pay2all",
  )
    .trim()
    .toLowerCase();
  return { from, to, date, returnDate, adults, children, infants, cabinClass, provider };
}

async function handleSearch(request, body) {
  const url = new URL(request.url);
  const params = parseSearchParams(body, url);

  // Legacy / TBO / Amadeus path when explicitly requested.
  if (params.provider === "tbo" || params.provider === "amadeus" || params.provider === "legacy") {
    return Response.json(
      await searchFlights({
        from: params.from,
        to: params.to,
        date: params.date,
        adults: params.adults,
      }),
    );
  }

  // Default: Pay2All search (UAT / test API). Sample fallback only if the test API fails.
  if (params.provider === "pay2all" || pay2allConfigured()) {
    const result = await searchPay2allFlights({
      from: params.from,
      to: params.to,
      date: params.date,
      returnDate: params.returnDate,
      adults: params.adults,
      children: params.children,
      infants: params.infants,
      cabinClass: params.cabinClass,
    });
    return Response.json(result);
  }

  // No Pay2All token — keep existing TBO → Amadeus → sample chain.
  return Response.json(
    await searchFlights({
      from: params.from,
      to: params.to,
      date: params.date,
      adults: params.adults,
    }),
  );
}

async function handlePendingBook(request, body) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;
  const csrfBlocked = requireCsrfWeb(request, browser.browserId);
  if (csrfBlocked) return csrfBlocked;

  const bookingId = String(body.bookingId || body.orderId || "")
    .trim()
    .toUpperCase()
    .slice(0, 64);
  if (!bookingId) {
    return Response.json({ ok: false, error: "bookingId is required." }, { status: 400 });
  }

  const kind = "flight";
  const title = String(body.title || "Flight booking").slice(0, 200);
  const subtitle = String(body.subtitle || "").slice(0, 300);
  const guestName = String(body.guestName || body.customerName || "Guest").slice(0, 120);
  const email = String(body.email || body.customerEmail || "").slice(0, 160);
  const amountInr = Number(body.amountInr ?? body.amount) || 0;
  const amountPi = Number(body.amountPi) || 0;
  const status = String(body.status || "pending").slice(0, 40) || "pending";

  const notify = await notifyAdminNewOrder({
    bookingType: kind,
    kind,
    bookingId,
    orderId: bookingId,
    customerName: guestName,
    customerEmail: email,
    paymentMethod: body.paymentMethod || "Pi",
    amountInr,
    amountPi,
    amountUsd: body.amountUsd,
    mobile: body.mobile || body.phone,
    details: body.details || title,
    status,
    notifyCustomer: body.notifyCustomer !== false,
  });

  let persisted = null;
  try {
    persisted = await savePendingClientBooking({
      bookingId,
      kind,
      productId: body.productId,
      title,
      subtitle,
      guestName,
      email,
      amountInr,
      amountPi,
      amountUsd: body.amountUsd,
      guests: body.guests || body.adults || 1,
      nights: 1,
      paymentMethod: body.paymentMethod || "Pi",
      status,
      details: body.details || subtitle,
      meta: {
        phone: body.mobile || body.phone || "",
        mobile: body.mobile || body.phone || "",
        airline: body.airline || "",
        flightNo: body.flightNo || "",
        from: body.from || "",
        to: body.to || "",
        departDate: body.departDate || body.date || "",
        returnDate: body.returnDate || "",
        cabinClass: body.cabinClass || "",
        resultIndex: body.resultIndex || "",
        traceId: body.traceId || "",
        sample: Boolean(body.sample),
        piPaymentId: body.piPaymentId || "",
        piTxid: body.piTxid || "",
      },
    });
  } catch {
    persisted = { error: true };
  }

  return Response.json({
    ok: true,
    bookingId,
    status: "PENDING",
    persisted,
    ...notify,
    env: rechargeNotifyEnvStatus(),
  });
}

async function handleAdminConfirm(request, body) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    requireFlightTicketAdmin(
      request.headers.get("x-admin-key") || request.headers.get("authorization"),
    );
  } catch (err) {
    const status = err?.status || 401;
    return Response.json({ ok: false, error: err.message || "Unauthorized." }, { status });
  }

  const bookingId = String(body.bookingId || body.orderId || "")
    .trim()
    .toUpperCase();
  if (!bookingId) {
    return Response.json({ ok: false, error: "bookingId is required." }, { status: 400 });
  }

  // Admin verifies Pi payment only — never call Pay2All book/ticket.
  const updated = await updateBookingByBookingId(bookingId, {
    status: "confirmed",
    subtitle: body.subtitle,
    metaPatch: {
      adminConfirmed: true,
      adminNote: String(body.note || "Pi payment verified").slice(0, 200),
    },
  });

  try {
    await notifyAdminNewOrder({
      bookingType: "flight",
      kind: "flight",
      bookingId,
      orderId: bookingId,
      customerName: body.guestName,
      customerEmail: body.email,
      paymentMethod: "Pi",
      amountInr: body.amountInr,
      amountPi: body.amountPi,
      details: `Admin confirmed Pi payment · ${bookingId}`,
      status: "confirmed",
      notifyCustomer: true,
    });
  } catch {
    /* fail-soft */
  }

  return Response.json({ ok: true, booking: updated });
}

async function handleRequest(request) {
  const url = new URL(request.url);
  let body = {};
  if (request.method === "POST") {
    const bodyRead = await readWebBodyLimited(request, BODY_MAX_DEFAULT);
    if (!bodyRead.ok) return bodyRead.response;
    try {
      body = bodyRead.text ? JSON.parse(bodyRead.text) : {};
    } catch {
      return Response.json(
        { ok: false, ...safeApiError(new SyntaxError("Invalid JSON")), flights: [] },
        { status: 400 },
      );
    }
  }

  const purpose = String(body.purpose || url.searchParams.get("purpose") || "")
    .trim()
    .toLowerCase();

  if (purpose === "pending-book") {
    return handlePendingBook(request, body);
  }
  if (purpose === "admin-confirm") {
    return handleAdminConfirm(request, body);
  }

  // Search path
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    return await handleSearch(request, body);
  } catch (err) {
    return Response.json({ ...safeApiError(err), flights: [] }, { status: 500 });
  }
}

/** Prefer POST so browsers always send Origin (required by sameAppOriginWeb). */
export async function POST(request) {
  return handleRequest(request);
}

export async function GET(request) {
  return handleRequest(request);
}

export default async function handler(req, res) {
  const url = `http://${req.headers.host || "localhost"}${req.url}`;
  let raw = "{}";
  if (req.method === "POST") {
    const bodyRead = await readNodeBodyLimited(req, BODY_MAX_DEFAULT);
    if (!bodyRead.ok) {
      res.status(bodyRead.status).json({
        source: "error",
        message: bodyRead.error,
        flights: [],
        hotels: [],
      });
      return;
    }
    raw = bodyRead.raw.toString("utf8") || "{}";
  }
  const request = new Request(url, {
    method: req.method || "GET",
    headers: req.headers,
    body: req.method === "POST" ? raw : undefined,
  });
  const response = await handleRequest(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
