/**
 * Hotels search + folded Bus Booking (search / pending-book / admin approve|reject).
 * One serverless function so Testnet stays within Vercel Hobby's 12-function limit.
 * Hotel search behavior is unchanged when purpose is absent.
 */
import { searchHotels, searchBuses, normalizeAirport } from "../server/travel.js";
import {
  savePendingClientBooking,
  updateBookingByBookingId,
} from "../server/bookings.js";
import { notifyAdminNewOrder, rechargeNotifyEnvStatus } from "../server/rechargeNotify.js";
import { requireFlightTicketAdmin } from "../server/flightTickets.js";
import {
  BODY_MAX_DEFAULT,
  BODY_MAX_SEARCH,
  readNodeBodyLimited,
  readWebBodyLimited,
} from "../server/httpBody.js";
import {
  rateLimitWeb,
  paymentRateLimitWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
  sameAppOriginWeb,
  requireAppOriginWeb,
  safeApiError,
} from "../server/security.js";

async function handleHotelSearch(request, body) {
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const url = new URL(request.url);
    const city = normalizeAirport(body.city ?? url.searchParams.get("city"), "GOI");
    const checkin = String(body.checkin ?? url.searchParams.get("checkin") ?? "").slice(0, 10);
    const nights = Math.min(
      14,
      Math.max(1, Number(body.nights ?? url.searchParams.get("nights")) || 3),
    );
    const adults = Math.min(
      6,
      Math.max(1, Number(body.adults ?? url.searchParams.get("adults")) || 2),
    );
    const result = await searchHotels({ city, checkin, nights, adults });
    return Response.json(result);
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json(
        { ...safeApiError(err), hotels: [], message: "Invalid JSON body." },
        { status: 400 },
      );
    }
    return Response.json({ ...safeApiError(err), hotels: [] }, { status: 500 });
  }
}

async function handleBusSearch(request, body) {
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const url = new URL(request.url);
    const from = normalizeAirport(body.from ?? url.searchParams.get("from"), "BOM");
    const to = normalizeAirport(body.to ?? url.searchParams.get("to"), "GOI");
    const date = String(body.date ?? url.searchParams.get("date") ?? "").slice(0, 10);
    const adults = Math.min(
      6,
      Math.max(1, Number(body.adults ?? body.passengers ?? url.searchParams.get("adults")) || 1),
    );
    const result = await searchBuses({ from, to, date, adults });
    return Response.json(result);
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json(
        { ...safeApiError(err), buses: [], message: "Invalid JSON body." },
        { status: 400 },
      );
    }
    return Response.json({ ...safeApiError(err), buses: [] }, { status: 500 });
  }
}

async function handleBusPendingBook(request, body) {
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

  const kind = "bus";
  const title = String(body.title || "Bus booking").slice(0, 200);
  const subtitle = String(body.subtitle || "").slice(0, 300);
  const guestName = String(body.guestName || body.customerName || "Guest").slice(0, 120);
  const email = String(body.email || body.customerEmail || "").slice(0, 160);
  const amountInr = Number(body.amountInr ?? body.amount) || 0;
  const amountPi = Number(body.amountPi) || 0;
  const status = String(body.status || "pending").slice(0, 40) || "pending";
  const guests = Math.min(6, Math.max(1, Number(body.guests || body.passengers || body.adults) || 1));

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
      guests,
      nights: 1,
      paymentMethod: body.paymentMethod || "Pi",
      status,
      details: body.details || subtitle,
      meta: {
        phone: body.mobile || body.phone || "",
        mobile: body.mobile || body.phone || "",
        travelDate: body.date || body.travelDate || "",
        from: body.from || "",
        to: body.to || "",
        seatPref: body.seatPref || body.requests || "",
        piPaymentId: body.piPaymentId || "",
        piTxid: body.piTxid || "",
      },
    });
  } catch {
    persisted = { error: true };
  }

  let notify = {
    emailSent: false,
    adminEmailSent: false,
    customerEmailSent: false,
    skipped: true,
  };
  if (!persisted?.duplicate) {
    notify = await notifyAdminNewOrder({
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

async function handleBusAdminDecision(request, body, decision) {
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

  const nextStatus = decision === "reject" ? "rejected" : "confirmed";
  const label = decision === "reject" ? "REJECTED" : "CONFIRMED";
  const updated = await updateBookingByBookingId(bookingId, {
    status: nextStatus,
    subtitle: body.subtitle || undefined,
    metaPatch: {
      adminDecision: nextStatus,
      adminNote: String(
        body.note ||
          (decision === "reject" ? "Rejected by admin" : "Pi payment verified by admin"),
      ).slice(0, 200),
    },
  });

  try {
    await notifyAdminNewOrder({
      bookingType: "bus",
      kind: "bus",
      bookingId,
      orderId: bookingId,
      customerName: body.guestName,
      customerEmail: body.email,
      paymentMethod: "Pi",
      amountInr: body.amountInr,
      amountPi: body.amountPi,
      details: `Admin ${label.toLowerCase()} bus booking · ${bookingId}`,
      status: nextStatus,
      notifyCustomer: true,
    });
  } catch {
    /* fail-soft */
  }

  return Response.json({ ok: true, booking: updated, status: nextStatus });
}

async function handleRequest(request) {
  const url = new URL(request.url);
  let body = {};
  if (request.method === "POST") {
    const purposePeek = String(url.searchParams.get("purpose") || "")
      .trim()
      .toLowerCase();
    const max =
      purposePeek.startsWith("bus-") ||
      purposePeek === "pending-book" ||
      purposePeek === "admin-confirm" ||
      purposePeek === "admin-reject"
        ? BODY_MAX_DEFAULT
        : BODY_MAX_SEARCH;
    const bodyRead = await readWebBodyLimited(request, max);
    if (!bodyRead.ok) return bodyRead.response;
    try {
      body = bodyRead.text ? JSON.parse(bodyRead.text) : {};
    } catch {
      return Response.json(
        { ok: false, ...safeApiError(new SyntaxError("Invalid JSON")), hotels: [], buses: [] },
        { status: 400 },
      );
    }
  }

  const purpose = String(body.purpose || url.searchParams.get("purpose") || "")
    .trim()
    .toLowerCase();
  const type = String(body.type || url.searchParams.get("type") || "")
    .trim()
    .toLowerCase();

  if (purpose === "bus-search" || type === "bus") {
    return handleBusSearch(request, body);
  }
  if (purpose === "bus-pending-book") {
    return handleBusPendingBook(request, body);
  }
  if (purpose === "bus-admin-confirm") {
    return handleBusAdminDecision(request, body, "confirm");
  }
  if (purpose === "bus-admin-reject") {
    return handleBusAdminDecision(request, body, "reject");
  }

  return handleHotelSearch(request, body);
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
        buses: [],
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
