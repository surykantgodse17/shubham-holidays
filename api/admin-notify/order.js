import { notifyAdminNewOrder } from "../../server/rechargeNotify.js";
import { readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
} from "../../server/security.js";

const BODY_MAX = 16 * 1024;

/**
 * Fail-soft admin new-order email for UPI / client-side pending bookings
 * (flights/hotels/packages that do not go through Pi completePayment).
 */
export async function POST(request) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;
  const csrfBlocked = requireCsrfWeb(request, browser.browserId);
  if (csrfBlocked) return csrfBlocked;

  try {
    const bodyRead = await readWebBodyLimited(request, BODY_MAX);
    if (!bodyRead.ok) return bodyRead.response;
    const body = bodyRead.text ? JSON.parse(bodyRead.text) : {};
    const kind = String(body.bookingType || body.kind || "").trim();
    if (!kind) {
      return Response.json({ ok: false, error: "Missing booking type." }, { status: 400 });
    }
    const orderId = String(body.orderId || body.bookingId || "").trim().slice(0, 64);
    if (!orderId) {
      return Response.json({ ok: false, error: "Missing order / booking ID." }, { status: 400 });
    }

    const notify = await notifyAdminNewOrder({
      bookingType: kind,
      kind,
      orderId,
      bookingId: orderId,
      customerName: String(body.customerName || body.guestName || "Guest").slice(0, 120),
      customerEmail: String(body.customerEmail || body.email || "").slice(0, 160),
      mobile: String(body.mobile || body.phone || "").slice(0, 20),
      company: String(body.company || "").slice(0, 80),
      details: String(body.details || body.title || "").slice(0, 400),
      amountInr: Number(body.amountInr) || 0,
      amountPi: Number(body.amountPi) || 0,
      paymentMethod: String(body.paymentMethod || "UPI").slice(0, 80),
      status: String(body.status || "pending").slice(0, 40),
      extra: body.extra ? String(body.extra).slice(0, 500) : "",
    });

    // Always 200 so client booking UX is never blocked by mail.
    return Response.json({ ok: true, notify });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
    }
    return Response.json({
      ok: true,
      notify: {
        emailSent: false,
        whatsappSent: false,
        skipped: false,
        error: err instanceof Error ? err.message : "Notify failed.",
      },
    });
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }
  const bodyRead = await readNodeBodyLimited(req, BODY_MAX);
  if (!bodyRead.ok) {
    res.status(bodyRead.status).json({ ok: false, error: bodyRead.error });
    return;
  }
  const url = `http://${req.headers.host || "localhost"}/api/admin-notify/order`;
  const request = new Request(url, {
    method: "POST",
    headers: req.headers,
    body: bodyRead.raw.toString("utf8") || "{}",
  });
  const response = await POST(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
