import { searchHotels, normalizeIndiaHotelCity } from "../server/travel.js";
import { searchBuses, normalizeBusCity } from "../server/buses.js";
import { fetchPay2allBusSeatLayout, listPay2allBusCitiesCatalog } from "../server/pay2allBuses.js";
import { submitPay2allForBusBooking } from "../server/busPay2allSubmit.js";
import { loadBookingByBookingId } from "../server/bookings.js";
import { pay2allConfigured, pay2allWalletReady } from "../server/pay2all.js";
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

function resolveTravelKind(body, fallback = "hotel") {
  const raw = String(body.kind || body.bookingType || fallback)
    .trim()
    .toLowerCase();
  return raw === "bus" ? "bus" : "hotel";
}

async function handleSearch(request, body) {
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const url = new URL(request.url);
    const city = normalizeIndiaHotelCity(body.city ?? url.searchParams.get("city"), "BOM");
    const checkin = String(body.checkin ?? url.searchParams.get("checkin") ?? "").slice(0, 10);
    const nights = Math.min(
      14,
      Math.max(1, Number(body.nights ?? url.searchParams.get("nights")) || 3),
    );
    const adults = Math.min(
      6,
      Math.max(1, Number(body.adults ?? url.searchParams.get("adults")) || 2),
    );
    const children = Math.min(
      4,
      Math.max(
        0,
        Number(
          body.children ??
            body.child ??
            url.searchParams.get("children") ??
            url.searchParams.get("child"),
        ) || 0,
      ),
    );
    // Live INR (PAY2ALL_API_TOKEN) is resolved inside searchHotels. This handler
    // stays the only hotel serverless function. A failed live call returns sample INR.
    const result = await searchHotels({ city, checkin, nights, adults, children });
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
    const from = normalizeBusCity(body.from ?? url.searchParams.get("from"), "DEL");
    const to = normalizeBusCity(body.to ?? url.searchParams.get("to"), "BOM");
    const date = String(body.date ?? url.searchParams.get("date") ?? "").slice(0, 10);
    const passengers = Math.min(
      6,
      Math.max(1, Number(body.passengers ?? body.guests ?? url.searchParams.get("passengers")) || 1),
    );
    const result = await searchBuses({ from, to, date, passengers });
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

  const kind = resolveTravelKind(body, "hotel");
  const title = String(
    body.title || (kind === "bus" ? "Bus booking" : "Hotel booking"),
  ).slice(0, 200);
  const subtitle = String(body.subtitle || "").slice(0, 300);
  const guestName = String(body.guestName || body.customerName || "Guest").slice(0, 120);
  const email = String(body.email || body.customerEmail || "").slice(0, 160);
  const amountInr = Number(body.amountInr ?? body.amount) || 0;
  const amountPi = Number(body.amountPi) || 0;
  const status = String(body.status || "pending").slice(0, 40) || "pending";
  const nights = Math.min(14, Math.max(1, Number(body.nights) || 1));
  const guests = Math.min(6, Math.max(1, Number(body.guests || body.adults || body.passengers) || 1));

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
      nights,
      paymentMethod: body.paymentMethod || "Pi",
      status,
      details: body.details || subtitle,
      meta: {
        phone: body.mobile || body.phone || "",
        mobile: body.mobile || body.phone || "",
        checkin: body.checkin || body.date || "",
        checkout: body.checkout || "",
        travelDate: body.date || body.checkin || "",
        from: body.from || "",
        to: body.to || "",
        adults: body.adults || guests,
        children: body.children || 0,
        passengers: body.passengers || guests,
        requests: body.requests || "",
        piPaymentId: body.piPaymentId || "",
        piTxid: body.piTxid || "",
      },
    });
  } catch {
    persisted = { error: true };
  }

  // Skip mail when row already exists (e.g. payments/complete already notified).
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

async function handleBusSeatLayout(request, body) {
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  const tripId = String(body.tripId || body.id || "").trim();
  if (!tripId) {
    return Response.json({ ok: false, error: "Bus service is temporarily unavailable." }, { status: 400 });
  }
  try {
    const layout = await fetchPay2allBusSeatLayout(tripId);
    return Response.json({ ok: true, ...layout });
  } catch (err) {
    const status = err?.status === 503 ? 503 : 502;
    return Response.json(
      { ok: false, error: "Bus service is temporarily unavailable." },
      { status },
    );
  }
}

async function handleBusCities(request) {
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  if (!pay2allConfigured()) {
    return Response.json({ ok: true, source: "catalog", cities: [] });
  }
  try {
    const cities = await listPay2allBusCitiesCatalog();
    return Response.json({ ok: true, source: "live", cities });
  } catch {
    return Response.json({ ok: true, source: "catalog", cities: [] });
  }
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

  const kind = resolveTravelKind(body, "hotel");

  if (kind === "bus" && pay2allConfigured() && pay2allWalletReady()) {
    const row = await loadBookingByBookingId(bookingId);
    const tripId = String(row?.meta?.liveTripId || row?.meta?.pay2allTripId || "").trim();
    const pending = String(row?.status || "").toLowerCase() === "pending";
    if (tripId && pending) {
      try {
        const updated = await submitPay2allForBusBooking(bookingId);
        return Response.json({ ok: true, booking: updated });
      } catch (err) {
        const status = err?.status || 502;
        return Response.json(
          { ok: false, error: err instanceof Error ? err.message : "Provider bus book failed." },
          { status },
        );
      }
    }
  }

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
      bookingType: kind,
      kind,
      bookingId,
      orderId: bookingId,
      customerName: body.guestName,
      customerEmail: body.email,
      paymentMethod: "Pi",
      amountInr: body.amountInr,
      amountPi: body.amountPi,
      details: `Admin confirmed ${kind} Pi payment · ${bookingId}`,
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
    const purposePeek = String(url.searchParams.get("purpose") || "")
      .trim()
      .toLowerCase();
    const max =
      purposePeek === "pending-book" || purposePeek === "admin-confirm"
        ? BODY_MAX_DEFAULT
        : BODY_MAX_SEARCH;
    const bodyRead = await readWebBodyLimited(request, max);
    if (!bodyRead.ok) return bodyRead.response;
    try {
      body = bodyRead.text ? JSON.parse(bodyRead.text) : {};
    } catch {
      return Response.json(
        { ok: false, ...safeApiError(new SyntaxError("Invalid JSON")), hotels: [] },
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
  if (purpose === "bus-search" || purpose === "buses") {
    return handleBusSearch(request, body);
  }
  if (purpose === "bus-seat-layout" || purpose === "bus-seats") {
    return handleBusSeatLayout(request, body);
  }
  if (purpose === "bus-cities") {
    return handleBusCities(request);
  }

  return handleSearch(request, body);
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
