import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { searchFlights, searchHotels, normalizeAirport } from "./server/travel.js";
import { approvePayment, completePayment, requirePiCaller } from "./server/payments.js";
import {
  createUserToAppPayment,
  customerPaymentError,
  readIncompletePayment,
} from "./server/piUserPayments.js";
import { createOrderTicket } from "./server/orders.js";
import {
  sanitizeBookingMeta,
  savePendingClientBooking,
  listBookingsAdmin,
} from "./server/bookings.js";
import { createCheckoutSession, consumeCheckoutSession } from "./server/checkout.js";
import {
  downloadFlightTicket,
  lookupFlightOrder,
  requireFlightTicketAdmin,
  uploadFlightTicket,
  FLIGHT_TICKET_MAX_PDF_BYTES,
} from "./server/flightTickets.js";
import {
  createRechargeOrder,
  getRechargeOrderPublic,
  listRechargeOrdersAdmin,
  completeRechargeOrderAdmin,
  requireRechargeAdmin,
  RECHARGE_SCREENSHOT_MAX_BYTES,
} from "./server/rechargeOrders.js";
import { notifyAdminNewOrder } from "./server/rechargeNotify.js";
import { hideProviderBrand } from "./server/hideProviderBrand.js";
import { adminTestMailError, handleAdminTestMail } from "./server/adminTestMail.js";
import {
  rateLimit,
  sameAppOrigin,
  requireAppOrigin,
  paymentRateLimit,
  sessionRateLimit,
  ensureBrowserSession,
  requireBrowserSession,
  requireCsrf,
  issueCsrfToken,
  clientKey,
  safeApiError,
  PI_SANDBOX_CSP,
  PI_DEV_CSP,
} from "./server/security.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 5173);
const isProd = process.env.NODE_ENV === "production";

/** Exact Pi domain ownership key — served as raw bytes, no SPA/CSP wrapping. */
function readValidationKey(filename = "validation-key.txt") {
  const candidates = [
    path.join(__dirname, "public", filename),
    path.join(__dirname, "dist", filename),
  ];
  for (const file of candidates) {
    try {
      return fs.readFileSync(file);
    } catch {
      /* try next */
    }
  }
  return null;
}

function requestHosts(req) {
  return [
    req.hostname,
    req.headers.host,
    req.headers["x-forwarded-host"],
  ]
    .flatMap((h) => String(h || "").toLowerCase().split(","))
    .map((h) => h.trim().split(":")[0])
    .filter(Boolean);
}

function sendValidationKey(req, res) {
  const hosts = requestHosts(req);
  // Testnet 01 (Grok) uses the Staging/sandbox ownership key; Mainnet keeps validation-key.txt.
  const onGrok = hosts.some((h) => h.endsWith("apps.grok.bot") || h.endsWith(".grok.bot"));
  const file = onGrok ? "validation-key.sandbox.txt" : "validation-key.txt";
  const body = readValidationKey(file) || readValidationKey("validation-key.txt");
  if (!body) {
    res.status(404).type("text/plain").send("missing");
    return;
  }
  res.removeHeader("Content-Security-Policy");
  res.removeHeader("X-Frame-Options");
  res.setHeader("Content-Type", "text/plain");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", String(body.length));
  res.status(200).end(body);
}

async function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Strip X-Frame-Options on every response (Pi Sandbox/Browser embed). Grok CDN may still inject its own.
  app.use((req, res, next) => {
    const originalWriteHead = res.writeHead;
    res.writeHead = function (...args) {
      try {
        res.removeHeader("X-Frame-Options");
      } catch {
        /* ignore */
      }
      return originalWriteHead.apply(this, args);
    };
    next();
  });

  // Pi ownership verify — register before JSON/CSP middleware.
  app.get("/validation-key.txt", sendValidationKey);

  app.use(express.json({ limit: "64kb" }));
  const ticketJson = express.json({
    limit: `${Math.ceil((FLIGHT_TICKET_MAX_PDF_BYTES * 1.4) / 1024) + 8}kb`,
  });
  const rechargeAdminJson = express.json({
    limit: `${Math.ceil((RECHARGE_SCREENSHOT_MAX_BYTES * 1.4) / 1024) + 16}kb`,
  });

  app.use((req, res, next) => {
    if (req.path === "/validation-key.txt") return next();
    // Pi Sandbox / Pi Browser embed parents (pinet.com, minepi.com). Never send X-Frame-Options.
    res.removeHeader("X-Frame-Options");
    res.setHeader("Content-Security-Policy", isProd ? PI_SANDBOX_CSP : PI_DEV_CSP);
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });

  app.get("/api/health", async (_req, res) => {
    const { travelSearchMode } = await import("./server/travel.js");
    const mode = travelSearchMode();
    res.json({
      ok: true,
      searchMode: mode === "tbo" || mode === "amadeus" ? "live" : "sample",
      provider: mode,
      piRate: "1 Pi = $314159",
    });
  });

  // Folded on Vercel into /api/health (Hobby 12-function limit). Admin key required.
  app.get("/api/admin/mail-test", (_req, res) => {
    res.status(405).json({ ok: false, error: "Method not allowed." });
  });
  app.post("/api/admin/mail-test", async (req, res) => {
    try {
      const result = await handleAdminTestMail(req.headers);
      res.setHeader("Cache-Control", "no-store");
      res.json(result);
    } catch (err) {
      const safe = adminTestMailError(err);
      res.status(safe.status).json({ ok: false, error: safe.error });
    }
  });

  /** Mint HttpOnly browser cookie + CSRF token — rate-limited + same-app origin (not an auth grant). */
  function mintBrowserSession(req, res) {
    res.json({
      ok: true,
      browser: Boolean(req.shBrowserId),
      browserId: req.shBrowserId,
      csrf: issueCsrfToken(req.shBrowserId),
    });
  }
  app.get("/api/session", sessionRateLimit, requireAppOrigin, ensureBrowserSession, mintBrowserSession);
  // POST preferred — browsers always send Origin on POST (Pi Browser often omits it on GET).
  app.post("/api/session", sessionRateLimit, requireAppOrigin, ensureBrowserSession, mintBrowserSession);

  // Search: rate limit + HttpOnly cookie (Origin/Sec-Fetch secondary only).
  // Checkout/pay: rate limit + cookie + HMAC CSRF; pay also needs Pi Bearer.
  const protect = [rateLimit, sameAppOrigin, requireBrowserSession];
  const protectPay = [paymentRateLimit, requireAppOrigin, requireBrowserSession, requireCsrf];
  const protectCheckout = [paymentRateLimit, requireAppOrigin, requireBrowserSession, requireCsrf];
  // Admin lists match Vercel: payment limiter, and a verified admin key is exempt.
  function protectAdminList(req, res, next) {
    if (String(req.query?.purpose || "").trim().toLowerCase() === "education-fees-place-read") {
      return rateLimit(req, res, next);
    }
    if (String(req.query?.admin || "") === "1") {
      return paymentRateLimit(req, res, () =>
        requireAppOrigin(req, res, () => requireBrowserSession(req, res, next)),
      );
    }
    return rateLimit(req, res, () =>
      sameAppOrigin(req, res, () => requireBrowserSession(req, res, next)),
    );
  }

  async function flightsHandler(req, res) {
    try {
      const src = req.method === "POST" ? req.body || {} : req.query;
      const purpose = String(src.purpose || "").trim().toLowerCase();
      if (purpose === "pending-book") {
        const bookingId = String(src.bookingId || src.orderId || "")
          .trim()
          .toUpperCase()
          .slice(0, 64);
        if (!bookingId) {
          res.status(400).json({ ok: false, error: "bookingId is required." });
          return;
        }
        const kind = "flight";
        const title = String(src.title || "Flight booking").slice(0, 200);
        const subtitle = String(src.subtitle || "").slice(0, 300);
        const guestName = String(src.guestName || src.customerName || "Guest").slice(0, 120);
        const email = String(src.email || src.customerEmail || "").slice(0, 160);
        const amountInr = Number(src.amountInr ?? src.amount) || 0;
        const amountPi = Number(src.amountPi) || 0;
        const status = String(src.status || "pending").slice(0, 40) || "pending";
        const notify = await notifyAdminNewOrder({
          bookingType: kind,
          kind,
          bookingId,
          orderId: bookingId,
          customerName: guestName,
          customerEmail: email,
          paymentMethod: src.paymentMethod || "Pi",
          amountInr,
          amountPi,
          amountUsd: src.amountUsd,
          mobile: src.mobile || src.phone,
          details: src.details || title,
          status,
          notifyCustomer: src.notifyCustomer !== false,
        });
        let persisted = null;
        try {
          persisted = await savePendingClientBooking({
            bookingId,
            kind,
            productId: src.productId,
            title,
            subtitle,
            guestName,
            email,
            amountInr,
            amountPi,
            amountUsd: src.amountUsd,
            guests: src.guests || src.adults || 1,
            nights: 1,
            paymentMethod: src.paymentMethod || "Pi",
            status,
            details: src.details || subtitle,
            meta: {
              phone: src.mobile || src.phone || "",
              airline: src.airline || "",
              flightNo: src.flightNo || "",
              from: src.from || "",
              to: src.to || "",
              sample: Boolean(src.sample),
            },
          });
        } catch {
          persisted = { error: true };
        }
        res.json({ ok: true, bookingId, status: "PENDING", persisted, ...notify });
        return;
      }
      if (purpose === "admin-confirm") {
        requireFlightTicketAdmin(req.headers["x-admin-key"] || req.headers.authorization);
        const { updateBookingByBookingId } = await import("./server/bookings.js");
        const bookingId = String(src.bookingId || src.orderId || "")
          .trim()
          .toUpperCase();
        if (!bookingId) {
          res.status(400).json({ ok: false, error: "bookingId is required." });
          return;
        }
        const updated = await updateBookingByBookingId(bookingId, {
          status: "confirmed",
          subtitle: src.subtitle,
          metaPatch: {
            adminConfirmed: true,
            adminNote: String(src.note || "Pi payment verified").slice(0, 200),
          },
        });
        res.json({ ok: true, booking: updated });
        return;
      }
      const from = normalizeAirport(src.from, "DEL");
      const to = normalizeAirport(src.to, "BOM");
      const date = String(src.date || "").slice(0, 10);
      const returnDate = String(src.returnDate || src.return_date || "").slice(0, 10);
      const adults = Math.min(6, Math.max(1, Number(src.adults) || 1));
      const children = Math.min(4, Math.max(0, Number(src.children) || 0));
      const infants = Math.min(2, Math.max(0, Number(src.infants) || 0));
      const cabinClass = String(src.cabinClass || src.cabin_class || "Economy");
      const provider = String(src.provider || "pay2all").trim().toLowerCase();
      if (provider === "tbo" || provider === "amadeus" || provider === "legacy") {
        const result = await searchFlights({ from, to, date, adults });
        res.json(result);
        return;
      }
      const { searchPay2allFlights } = await import("./server/pay2allFlights.js");
      const { pay2allConfigured } = await import("./server/pay2all.js");
      if (provider === "pay2all" || pay2allConfigured()) {
        const result = await searchPay2allFlights({
          from,
          to,
          date,
          returnDate,
          adults,
          children,
          infants,
          cabinClass,
        });
        res.json(result);
        return;
      }
      const result = await searchFlights({ from, to, date, adults });
      res.json(result);
    } catch (err) {
      const status = err?.status || 500;
      if (status === 401 || status === 403 || status === 404 || status === 400) {
        res.status(status).json({ ok: false, error: err.message || "Request failed." });
        return;
      }
      res.status(500).json({ ...safeApiError(err), flights: [] });
    }
  }

  async function hotelsHandler(req, res) {
    try {
      const src = req.method === "POST" ? req.body || {} : req.query;
      const purpose = String(src.purpose || "").trim().toLowerCase();
      const travelKind = (() => {
        const raw = String(src.kind || src.bookingType || "hotel")
          .trim()
          .toLowerCase();
        return raw === "bus" ? "bus" : "hotel";
      })();
      if (purpose === "pending-book") {
        const bookingId = String(src.bookingId || src.orderId || "")
          .trim()
          .toUpperCase()
          .slice(0, 64);
        if (!bookingId) {
          res.status(400).json({ ok: false, error: "bookingId is required." });
          return;
        }
        const kind = travelKind;
        const title = String(
          src.title || (kind === "bus" ? "Bus booking" : "Hotel booking"),
        ).slice(0, 200);
        const subtitle = String(src.subtitle || "").slice(0, 300);
        const guestName = String(src.guestName || src.customerName || "Guest").slice(0, 120);
        const email = String(src.email || src.customerEmail || "").slice(0, 160);
        const amountInr = Number(src.amountInr ?? src.amount) || 0;
        const amountPi = Number(src.amountPi) || 0;
        const status = String(src.status || "pending").slice(0, 40) || "pending";
        const nights = Math.min(14, Math.max(1, Number(src.nights) || 1));
        const guests = Math.min(
          6,
          Math.max(1, Number(src.guests || src.adults || src.passengers) || 1),
        );
        let persisted = null;
        try {
          persisted = await savePendingClientBooking({
            bookingId,
            kind,
            productId: src.productId,
            title,
            subtitle,
            guestName,
            email,
            amountInr,
            amountPi,
            amountUsd: src.amountUsd,
            guests,
            nights,
            paymentMethod: src.paymentMethod || "Pi",
            status,
            details: src.details || subtitle,
            meta: {
              phone: src.mobile || src.phone || "",
              mobile: src.mobile || src.phone || "",
              checkin: src.checkin || src.date || "",
              checkout: src.checkout || "",
              travelDate: src.date || src.checkin || "",
              from: src.from || "",
              to: src.to || "",
              passengers: src.passengers || guests,
              piPaymentId: src.piPaymentId || "",
              piTxid: src.piTxid || "",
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
            paymentMethod: src.paymentMethod || "Pi",
            amountInr,
            amountPi,
            amountUsd: src.amountUsd,
            mobile: src.mobile || src.phone,
            details: src.details || title,
            status,
            notifyCustomer: src.notifyCustomer !== false,
          });
        }
        res.json({ ok: true, bookingId, status: "PENDING", persisted, ...notify });
        return;
      }
      if (purpose === "admin-confirm") {
        requireFlightTicketAdmin(req.headers["x-admin-key"] || req.headers.authorization);
        const { updateBookingByBookingId, loadBookingByBookingId } = await import(
          "./server/bookings.js"
        );
        const { submitPay2allForBusBooking } = await import("./server/busPay2allSubmit.js");
        const { pay2allConfigured, pay2allWalletReady } = await import("./server/pay2all.js");
        const bookingId = String(src.bookingId || src.orderId || "")
          .trim()
          .toUpperCase();
        if (!bookingId) {
          res.status(400).json({ ok: false, error: "bookingId is required." });
          return;
        }
        const kind = travelKind;
        if (kind === "bus" && pay2allConfigured() && pay2allWalletReady()) {
          const row = await loadBookingByBookingId(bookingId);
          const tripId = String(row?.meta?.liveTripId || row?.meta?.pay2allTripId || "").trim();
          const pending = String(row?.status || "").toLowerCase() === "pending";
          if (tripId && pending) {
            try {
              const updated = await submitPay2allForBusBooking(bookingId);
              res.json({ ok: true, booking: updated });
              return;
            } catch (err) {
              const status = err?.status || 502;
              res.status(status).json({
                ok: false,
                error: err instanceof Error ? err.message : "Provider bus book failed.",
              });
              return;
            }
          }
        }
        const updated = await updateBookingByBookingId(bookingId, {
          status: "confirmed",
          subtitle: src.subtitle,
          metaPatch: {
            adminConfirmed: true,
            adminNote: String(src.note || "Pi payment verified").slice(0, 200),
          },
        });
        try {
          await notifyAdminNewOrder({
            bookingType: kind,
            kind,
            bookingId,
            orderId: bookingId,
            customerName: src.guestName,
            customerEmail: src.email,
            paymentMethod: "Pi",
            amountInr: src.amountInr,
            amountPi: src.amountPi,
            details: `Admin confirmed ${kind} Pi payment · ${bookingId}`,
            status: "confirmed",
            notifyCustomer: true,
          });
        } catch {
          /* fail-soft */
        }
        res.json({ ok: true, booking: updated });
        return;
      }
      if (purpose === "bus-seat-layout" || purpose === "bus-seats") {
        const { fetchPay2allBusSeatLayout } = await import("./server/pay2allBuses.js");
        const tripId = String(src.tripId || src.id || "").trim();
        if (!tripId) {
          res.status(400).json({ ok: false, error: "Bus service is temporarily unavailable." });
          return;
        }
        try {
          const layout = await fetchPay2allBusSeatLayout(tripId);
          res.json({ ok: true, ...layout });
        } catch (err) {
          const status = err?.status === 503 ? 503 : 502;
          res.status(status).json({ ok: false, error: "Bus service is temporarily unavailable." });
        }
        return;
      }
      if (purpose === "bus-cities") {
        const { listPay2allBusCitiesCatalog } = await import("./server/pay2allBuses.js");
        const { pay2allConfigured } = await import("./server/pay2all.js");
        if (!pay2allConfigured()) {
          res.json({ ok: true, source: "catalog", cities: [] });
          return;
        }
        try {
          const cities = await listPay2allBusCitiesCatalog();
          res.json({ ok: true, source: "live", cities });
        } catch {
          res.json({ ok: true, source: "catalog", cities: [] });
        }
        return;
      }
      if (purpose === "bus-search" || purpose === "buses") {
        const { searchBuses, normalizeBusCity } = await import("./server/buses.js");
        const from = normalizeBusCity(src.from, "DEL");
        const to = normalizeBusCity(src.to, "BOM");
        const date = String(src.date || "").slice(0, 10);
        const passengers = Math.min(6, Math.max(1, Number(src.passengers || src.guests) || 1));
        const result = await searchBuses({ from, to, date, passengers });
        res.json(result);
        return;
      }
      const { normalizeIndiaHotelCity } = await import("./server/travel.js");
      const city = normalizeIndiaHotelCity(src.city, "BOM");
      const checkin = String(src.checkin || "").slice(0, 10);
      const nights = Math.min(14, Math.max(1, Number(src.nights) || 3));
      const adults = Math.min(6, Math.max(1, Number(src.adults) || 2));
      const children = Math.min(4, Math.max(0, Number(src.children || src.child) || 0));
      const result = await searchHotels({ city, checkin, nights, adults, children });
      res.json(result);
    } catch (err) {
      const status = err?.status || 500;
      if (status === 401 || status === 403 || status === 400 || status === 404) {
        res.status(status).json({ ok: false, error: err.message || "Request failed." });
        return;
      }
      res.status(500).json({ ...safeApiError(err), hotels: [], buses: [] });
    }
  }

  app.post("/api/flights", ...protect, flightsHandler);
  app.get("/api/flights", ...protect, flightsHandler);
  function hotelPostGuard(req, res, next) {
    const purpose = String(req.body?.purpose || "").trim().toLowerCase();
    if (purpose === "pending-book" || purpose === "admin-confirm") {
      return paymentRateLimit(req, res, () =>
        requireAppOrigin(req, res, () =>
          requireBrowserSession(req, res, () =>
            requireCsrf(req, res, () => next()),
          ),
        ),
      );
    }
    // bus-search uses the same light origin + session guard as hotel search
    return rateLimit(req, res, () =>
      sameAppOrigin(req, res, () => requireBrowserSession(req, res, () => next())),
    );
  }
  app.post("/api/hotels", hotelPostGuard, hotelsHandler);
  app.get("/api/hotels", ...protect, hotelsHandler);

  app.post("/api/checkout/sessions", ...protectCheckout, async (req, res) => {
    try {
      const session = await createCheckoutSession({
        browserId: req.shBrowserId,
        clientIp: clientKey(req),
        kind: req.body?.kind,
        productId: req.body?.productId || req.body?.id,
        guests: req.body?.guests,
        nights: req.body?.nights,
        bookingId: req.body?.bookingId,
        memo: req.body?.memo,
      });
      res.json({ ok: true, ...session });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 401 || status === 400 || status === 403 || status === 404 || status === 503
          ? err.message
          : "Could not start checkout.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.post("/api/orders", ...protectPay, requireBrowserSession, async (req, res) => {
    try {
      const caller = await requirePiCaller(req.headers.authorization, req.headers.host || "");
      const checkoutId = String(req.body?.checkoutId || req.body?.checkoutSessionId || "").trim();
      if (!checkoutId) {
        res.status(400).json({ ok: false, error: "Missing checkout session. Start checkout again." });
        return;
      }
      // Price only from server-stored session — ignore client kind/productId/qty.
      const locked = await consumeCheckoutSession({
        checkoutId,
        browserId: req.shBrowserId,
        bookingId: req.body?.bookingId,
        memo: req.body?.memo,
      });
      const order = await createOrderTicket({
        uid: caller.uid,
        bookingId: locked.bookingId || req.body?.bookingId,
        kind: locked.kind,
        productId: locked.productId,
        guests: locked.guests,
        nights: locked.nights,
        memo: locked.memo,
      });
      res.json({ ok: true, checkoutId, ...order });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 401 || status === 400 || status === 403 || status === 404 || status === 409 || status === 503
          ? err.message
          : "Could not create order.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  async function incompletePaymentHandler(req, res) {
    try {
      const data = await readIncompletePayment(req.headers.authorization);
      res.json(data);
    } catch (err) {
      const mapped = customerPaymentError(err, "We couldn't start the Pi payment. Please try again.");
      res.status(mapped.status).json({ ok: false, error: mapped.message });
    }
  }
  app.get("/api/payments/incomplete", ...protectPay, incompletePaymentHandler);
  app.post("/api/payments/incomplete", ...protectPay, incompletePaymentHandler);

  app.post("/api/payments/user_to_app", ...protectPay, async (req, res) => {
    try {
      const data = await createUserToAppPayment(
        req.headers.authorization,
        JSON.stringify(req.body ?? {}),
      );
      res.json(data);
    } catch (err) {
      const mapped = customerPaymentError(err, "We couldn't start the Pi payment. Please try again.");
      res.status(mapped.status).json({ ok: false, error: mapped.message });
    }
  });

  app.post("/api/payments/approve", ...protectPay, async (req, res) => {
    try {
      const data = await approvePayment(
        req.body?.paymentId,
        req.headers.authorization,
        req.body?.orderToken,
        req.headers.host || "",
      );
      res.json({ ok: true, data });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 401 || status === 400 || status === 403 || status === 503
          ? err.message
          : "Payment approval failed.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.post("/api/payments/complete", ...protectPay, async (req, res) => {
    try {
      const data = await completePayment(
        req.body?.paymentId,
        req.body?.txid,
        req.headers.authorization,
        req.body?.orderToken,
        {
          bookingId: req.body?.bookingId,
          guestName: req.body?.guestName,
          email: req.body?.email,
          title: req.body?.title,
          subtitle: req.body?.subtitle,
          meta: sanitizeBookingMeta(req.body?.meta),
        },
        req.headers.host || "",
      );
      res.json({ ok: true, data });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 401 || status === 400 || status === 403 || status === 503
          ? err.message
          : "Payment completion failed.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.get("/api/flight-orders/lookup", protectAdminList, async (req, res) => {
    try {
      if (String(req.query?.admin || "") === "1") {
        requireFlightTicketAdmin(req.headers["x-admin-key"] || req.headers.authorization);
        const data = await listBookingsAdmin({ kind: req.query?.kind || "hotel" });
        res.setHeader("Cache-Control", "no-store");
        res.json({ ok: true, ...data });
        return;
      }
      const order = await lookupFlightOrder(req.query?.orderId || req.query?.id || "");
      res.json({ ok: true, order });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 400 || status === 404 || status === 401 || status === 403 || status === 503
          ? err.message
          : "Could not look up order.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.post("/api/flight-orders/lookup", ...protect, async (req, res) => {
    try {
      const order = await lookupFlightOrder(req.body?.orderId || req.body?.id || "");
      res.json({ ok: true, order });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 400 || status === 404 || status === 401 || status === 403 || status === 503
          ? err.message
          : "Could not look up order.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.get("/api/flight-orders/ticket", ...protect, async (req, res) => {
    try {
      const file = await downloadFlightTicket(req.query?.orderId || req.query?.id || "");
      res.setHeader("Content-Type", file.contentType);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${String(file.filename).replace(/"/g, "")}"`,
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(200).end(file.bytes);
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 400 || status === 404 || status === 401 || status === 403 || status === 503
          ? err.message
          : "Could not download ticket.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.post("/api/flight-orders/ticket", ticketJson, ...protectPay, async (req, res) => {
    try {
      requireFlightTicketAdmin(req.headers["x-admin-key"] || req.headers.authorization);
      const result = await uploadFlightTicket({
        orderId: req.body?.orderId || req.body?.id,
        filename: req.body?.filename,
        contentType: req.body?.contentType,
        pdfBase64: req.body?.pdfBase64 || req.body?.pdf || req.body?.data,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 400 ||
        status === 401 ||
        status === 403 ||
        status === 404 ||
        status === 413 ||
        status === 503
          ? err.message
          : "Could not upload ticket.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.get("/api/recharge-orders", protectAdminList, async (req, res) => {
    try {
      if (String(req.query?.admin || "") === "1") {
        requireRechargeAdmin(req.headers["x-admin-key"] || req.headers.authorization);
        const adminPurpose = String(req.query?.purpose || "")
          .trim()
          .toLowerCase();
        if (adminPurpose === "wallet") {
          const { getAdminWalletDashboard } = await import("./server/rechargeOrders.js");
          const data = await getAdminWalletDashboard();
          res.setHeader("Cache-Control", "no-store");
          res.json({ ok: true, ...data });
          return;
        }
        const data = await listRechargeOrdersAdmin();
        res.setHeader("Cache-Control", "no-store");
        res.json({ ok: true, ...data });
        return;
      }
      const purpose = String(req.query?.purpose || "")
        .trim()
        .toLowerCase();
      if (purpose === "wallet") {
        res.status(403).json({ ok: false, error: "Forbidden." });
        return;
      }
      if (purpose === "education-fees-place-read") {
        const {
          EDUCATION_FEES_PLACE_READ_HEADER,
          educationFeesPlaceReadAllowed,
          readEducationFeesPlacesOnce,
        } = await import("./server/educationFeesPlaceRead.js");
        if (
          !educationFeesPlaceReadAllowed({
            vercelEnv: process.env.VERCEL_ENV,
            headerValue: req.headers[EDUCATION_FEES_PLACE_READ_HEADER],
          })
        ) {
          res.status(403).json({ ok: false, error: "Forbidden." });
          return;
        }
        const data = await readEducationFeesPlacesOnce();
        res.setHeader("Cache-Control", "no-store");
        res.status(data.ok ? 200 : 503).json(data);
        return;
      }
      if (purpose === "plans" || purpose === "circles") {
        const { pay2allConfigured, pay2allFetchCircles, pay2allFetchPlans } = await import(
          "./server/pay2all.js"
        );
        if (!pay2allConfigured()) {
          res.json(
            purpose === "circles"
              ? { ok: false, circles: [], error: "Circles unavailable." }
              : { ok: false, plans: [], categories: [], error: "Plans unavailable." },
          );
          return;
        }
        if (purpose === "circles") {
          const data = await pay2allFetchCircles();
          res.json(
            data.ok
              ? data
              : { ok: false, circles: [], error: data.message || "Circles unavailable." },
          );
          return;
        }
        try {
          const data = await pay2allFetchPlans({
            providerId: req.query?.provider_id || req.query?.providerId,
            circleId: req.query?.circle_id || req.query?.circleId,
            planType: req.query?.plan_type || req.query?.planType,
          });
          res.json(
            data.ok
              ? data
              : {
                  ok: false,
                  plans: [],
                  categories: [],
                  error: data.message || "Plans unavailable.",
                },
          );
        } catch (err) {
          if (Number(err?.status) === 400) {
            res.status(400).json({
              ok: false,
              plans: [],
              categories: [],
              error: hideProviderBrand(err.message || "Invalid plan request.", "Invalid plan request."),
            });
            return;
          }
          res.json({ ok: false, plans: [], categories: [], error: "Plans unavailable." });
        }
        return;
      }
      if (
        purpose === "bbps-categories" ||
        purpose === "bbps-menu" ||
        purpose === "bbps-billers" ||
        purpose === "bbps-biller"
      ) {
        const {
          pay2allConfigured,
          pay2allBbpsCategories,
          pay2allBbpsMenu,
          pay2allBbpsBillers,
          pay2allBbpsBillerDetails,
        } = await import("./server/pay2all.js");
        const { testModeBbpsGet } = await import("./server/billPaymentTestMode.js");
        const pay2allOn = pay2allConfigured();
        const category =
          req.query?.category || req.query?.slug || req.query?.billerSlug || "";
        const billerId = req.query?.biller_id || req.query?.billerId || req.query?.id || "";
        if (purpose === "bbps-billers") {
          const { isEducationFeesCategory, storedEducationFeesBillers } = await import(
            "./server/educationFeesBillers.js"
          );
          if (isEducationFeesCategory(category)) {
            res.json(storedEducationFeesBillers());
            return;
          }
        }
        if (purpose === "bbps-biller") {
          const {
            isEducationFeesCategory,
            isStoredEducationFeesBiller,
            storedEducationFeesBillerDetails,
          } = await import("./server/educationFeesBillers.js");
          if (isEducationFeesCategory(category) || isStoredEducationFeesBiller(billerId)) {
            res.json(storedEducationFeesBillerDetails(billerId));
            return;
          }
        }
        const testCatalog = testModeBbpsGet(purpose, {
          category,
          billerId,
          pay2allOn,
        });
        if (testCatalog) {
          res.json(testCatalog);
          return;
        }
        if (!pay2allOn) {
          res.json({
            ok: false,
            blocked: true,
            error: "Bill payment unavailable.",
            categories: [],
            billers: [],
          });
          return;
        }
        try {
          if (purpose === "bbps-categories") {
            const data = await pay2allBbpsCategories();
            res.json(
              data.ok
                ? data
                : {
                    ok: false,
                    blocked: true,
                    categories: [],
                    error: data.message || "Categories unavailable.",
                  },
            );
            return;
          }
          if (purpose === "bbps-menu") {
            res.json(await pay2allBbpsMenu({ includeFastag: true }));
            return;
          }
          if (purpose === "bbps-billers") {
            const data = await pay2allBbpsBillers({ category });
            res.json(
              data.ok
                ? data
                : {
                    ok: false,
                    billers: [],
                    error: data.message || "Billers unavailable.",
                    category,
                  },
            );
            return;
          }
          const data = await pay2allBbpsBillerDetails({ billerId });
          res.json(
            data.ok ? data : { ok: false, error: data.message || "Biller details unavailable." },
          );
        } catch (err) {
          const httpStatus = Number(err?.httpStatus || err?.status || 0);
          res.status(httpStatus === 403 || httpStatus === 401 ? httpStatus : 200).json({
            ok: false,
            blocked: httpStatus === 403 || httpStatus === 401,
            error: /pay\s*2\s*all|pay2all/i.test(String(err?.message || ""))
              ? "Bill payment unavailable."
              : String(err?.message || "Bill payment unavailable.").slice(0, 240),
            categories: [],
            billers: [],
          });
        }
        return;
      }
      const order = await getRechargeOrderPublic(req.query?.orderNo || req.query?.id || "");
      res.json({ ok: true, order });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 400 || status === 401 || status === 403 || status === 404 || status === 503
          ? err.message
          : "Could not look up recharge order.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.post("/api/recharge-orders", ...protectPay, async (req, res) => {
    try {
      if (String(req.body?.purpose || "") === "bbps-fetch") {
        const { pay2allConfigured, pay2allBbpsFetch } = await import("./server/pay2all.js");
        const { dummyBbpsFetchResult, shouldSkipPay2allBillNetwork } = await import(
          "./server/billPaymentTestMode.js"
        );
        if (
          shouldSkipPay2allBillNetwork({
            serviceType: req.body?.serviceType,
            category: req.body?.category || req.body?.bbpsCategory,
          })
        ) {
          res.json(dummyBbpsFetchResult());
          return;
        }
        if (!pay2allConfigured()) {
          res.json({ ok: false, blocked: true, error: "Bill fetch unavailable." });
          return;
        }
        try {
          const data = await pay2allBbpsFetch({
            billerId: req.body?.billerId || req.body?.biller_id,
            params: req.body?.params,
            mobileNumber: req.body?.mobileNumber || req.body?.mobile_number || req.body?.mobile,
          });
          res.json(data.ok ? data : { ok: false, error: data.message || "Bill fetch failed." });
        } catch (err) {
          const httpStatus = Number(err?.httpStatus || err?.status || 0);
          const status =
            httpStatus === 400 || httpStatus === 401 || httpStatus === 403 || httpStatus === 503
              ? httpStatus
              : 200;
          res.status(status).json({
            ok: false,
            blocked: httpStatus === 403 || httpStatus === 401,
            error: hideProviderBrand(String(err?.message || "Bill fetch failed."), "Bill fetch failed.").slice(0, 240),
          });
        }
        return;
      }
      if (String(req.body?.purpose || "") === "admin-notify") {
        const kind = String(req.body?.bookingType || req.body?.kind || req.body?.serviceType || "").trim();
        const orderId = String(req.body?.orderId || req.body?.bookingId || "")
          .trim()
          .slice(0, 64);
        if (!kind || !orderId) {
          res.status(400).json({ ok: false, error: "Missing booking type or order ID." });
          return;
        }
        const notify = await notifyAdminNewOrder({
          bookingType: kind,
          kind,
          orderId,
          bookingId: orderId,
          customerName: String(req.body?.customerName || req.body?.guestName || "Guest").slice(0, 120),
          customerEmail: String(req.body?.customerEmail || req.body?.email || "").slice(0, 160),
          mobile: String(req.body?.mobile || req.body?.phone || "").slice(0, 20),
          company: String(req.body?.company || "").slice(0, 80),
          details: String(req.body?.details || req.body?.title || "").slice(0, 400),
          amountInr: Number(req.body?.amountInr) || 0,
          amountPi: Number(req.body?.amountPi) || 0,
          paymentMethod: String(req.body?.paymentMethod || "Pi").slice(0, 80),
          status: String(req.body?.status || "pending").slice(0, 40),
          notifyCustomer: req.body?.notifyCustomer !== false,
        });
        let persisted = null;
        try {
          persisted = await savePendingClientBooking({
            bookingId: orderId,
            kind,
            productId: req.body?.productId,
            title: req.body?.title || req.body?.details,
            subtitle: req.body?.subtitle,
            guestName: req.body?.customerName || req.body?.guestName,
            email: req.body?.customerEmail || req.body?.email,
            amountInr: req.body?.amountInr,
            amountPi: req.body?.amountPi,
            amountUsd: req.body?.amountUsd,
            guests: req.body?.guests,
            nights: req.body?.nights,
            paymentMethod: req.body?.paymentMethod || "Pi",
            status: req.body?.status || "pending",
            details: req.body?.details,
            meta: {
              phone: req.body?.mobile || req.body?.phone || "",
              mobile: req.body?.mobile || req.body?.phone || "",
            },
          });
        } catch {
          persisted = { error: true };
        }
        res.json({ ok: true, ...notify, persisted });
        return;
      }
      const result = await createRechargeOrder({
        serviceType: req.body?.serviceType || req.body?.type,
        mobile: req.body?.mobile,
        subscriberId: req.body?.subscriberId || req.body?.number,
        company: req.body?.company || req.body?.billerName,
        circle: req.body?.circle,
        customerMobile: req.body?.customerMobile,
        amountInr: req.body?.amountInr ?? req.body?.amount,
        paymentMethod: req.body?.paymentMethod,
        piPaymentId: req.body?.piPaymentId,
        piTxid: req.body?.piTxid,
        customerEmail: req.body?.customerEmail || req.body?.email,
        bbpsCategory: req.body?.bbpsCategory || req.body?.category,
        bbpsBillerId: req.body?.bbpsBillerId || req.body?.billerId,
        bbpsReferenceId: req.body?.bbpsReferenceId || req.body?.referenceId,
        bbpsParams: req.body?.bbpsParams || req.body?.params,
        bbpsFetchAmount: req.body?.bbpsFetchAmount || req.body?.fetchAmount,
        bbpsCustomerName: req.body?.bbpsCustomerName || req.body?.customerName,
        bbpsBillNumber: req.body?.bbpsBillNumber || req.body?.billNumber,
        bbpsDueDate: req.body?.bbpsDueDate || req.body?.dueDate,
        bbpsPaymentBy: req.body?.bbpsPaymentBy || req.body?.paymentBy,
        billerName: req.body?.billerName,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 400 || status === 401 || status === 403 || status === 503
          ? err.message
          : "Could not create recharge order.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  app.post("/api/recharge-orders/complete", rechargeAdminJson, ...protectPay, async (req, res) => {
    try {
      requireRechargeAdmin(req.headers["x-admin-key"] || req.headers.authorization);
      const order = await completeRechargeOrderAdmin({
        orderNo: req.body?.orderNo ?? req.body?.order_no ?? req.body?.id,
        status: req.body?.status,
        action: req.body?.action,
        transactionId: req.body?.transactionId ?? req.body?.txnId,
        screenshotBase64: req.body?.screenshotBase64 || req.body?.screenshot || req.body?.data,
        screenshotFilename: req.body?.screenshotFilename || req.body?.filename,
        screenshotContentType: req.body?.screenshotContentType || req.body?.contentType,
      });
      res.json({ ok: true, order });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 400 ||
        status === 401 ||
        status === 403 ||
        status === 404 ||
        status === 409 ||
        status === 413 ||
        status === 503
          ? err.message
          : "Could not update recharge order.";
      res.status(status).json({ ok: false, error: safe });
    }
  });

  /** Fail-soft admin mail for pending client bookings (does not block the client). */
  app.post("/api/admin-notify/order", ...protectPay, async (req, res) => {
    try {
      const kind = String(req.body?.bookingType || req.body?.kind || "").trim();
      const orderId = String(req.body?.orderId || req.body?.bookingId || "")
        .trim()
        .slice(0, 64);
      if (!kind || !orderId) {
        res.status(400).json({ ok: false, error: "Missing booking type or order ID." });
        return;
      }
      const notify = await notifyAdminNewOrder({
        bookingType: kind,
        kind,
        orderId,
        bookingId: orderId,
        customerName: String(req.body?.customerName || req.body?.guestName || "Guest").slice(0, 120),
        customerEmail: String(req.body?.customerEmail || req.body?.email || "").slice(0, 160),
        mobile: String(req.body?.mobile || req.body?.phone || "").slice(0, 20),
        company: String(req.body?.company || "").slice(0, 80),
        details: String(req.body?.details || req.body?.title || "").slice(0, 400),
        amountInr: Number(req.body?.amountInr) || 0,
        amountPi: Number(req.body?.amountPi) || 0,
        paymentMethod: String(req.body?.paymentMethod || "Pi").slice(0, 80),
        status: String(req.body?.status || "pending").slice(0, 40),
        extra: req.body?.extra ? String(req.body.extra).slice(0, 500) : "",
      });
      res.json({ ok: true, notify });
    } catch (err) {
      res.json({
        ok: true,
        notify: {
          emailSent: false,
          whatsappSent: false,
          skipped: false,
          error: err instanceof Error ? err.message : "Notify failed.",
        },
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: __dirname,
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(__dirname, "dist");
    app.use(express.static(dist, { index: false }));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(dist, "index.html"));
    });
  }

  return app;
}

const app = await createApp();

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Shubham Holidays listening on http://127.0.0.1:${PORT}`);
  });
}

export default app;
