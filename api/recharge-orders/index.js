import {
  createRechargeOrder,
  getRechargeOrderPublic,
  listRechargeOrdersAdmin,
  requireRechargeAdmin,
} from "../../server/rechargeOrders.js";
import { notifyAdminNewOrder, rechargeNotifyEnvStatus } from "../../server/rechargeNotify.js";
import { readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  rateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
  sameAppOriginWeb,
} from "../../server/security.js";

const BODY_MAX = 64 * 1024;

export async function GET(request) {
  const url = new URL(request.url);
  const admin = url.searchParams.get("admin") === "1";

  if (admin) {
    const limited = await paymentRateLimitWeb(request);
    if (limited) return limited;
    const forbidden = requireAppOriginWeb(request);
    if (forbidden) return forbidden;
    const browser = requireBrowserSessionWeb(request);
    if (browser.error) return browser.error;
    try {
      requireRechargeAdmin(request.headers.get("x-admin-key") || request.headers.get("authorization"));
      const data = await listRechargeOrdersAdmin();
      return Response.json({ ok: true, ...data, env: rechargeNotifyEnvStatus() });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 401 || status === 403 || status === 503 ? err.message : "Could not list orders.";
      return Response.json({ ok: false, error: safe }, { status });
    }
  }

  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const originBlocked = sameAppOriginWeb(request);
  if (originBlocked) return originBlocked;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const orderNo = url.searchParams.get("orderNo") || url.searchParams.get("id") || "";
    const order = await getRechargeOrderPublic(orderNo);
    return Response.json({ ok: true, order });
  } catch (err) {
    const status = err?.status || 500;
    const safe =
      status === 400 || status === 404 ? err.message : "Could not look up order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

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

    // Folded former /api/admin-notify/order — stay within Vercel Hobby 12-function limit
    if (body.purpose === "admin-notify") {
      const kind = body.bookingType || body.kind || body.serviceType || "";
      const result = await notifyAdminNewOrder({
        bookingType: kind,
        kind,
        bookingId: body.bookingId,
        orderId: body.orderId || body.bookingId,
        customerName: body.customerName || body.guestName,
        customerEmail: body.customerEmail || body.email,
        paymentMethod: body.paymentMethod,
        amountInr: body.amountInr ?? body.amount,
        amountPi: body.amountPi,
        amountUsd: body.amountUsd,
        mobile: body.mobile || body.phone,
        company: body.company,
        details: body.details || body.title,
        status: body.status || "pending",
        notifyCustomer: body.notifyCustomer !== false,
      });
      return Response.json({ ok: true, ...result, env: rechargeNotifyEnvStatus() });
    }

    const result = await createRechargeOrder({
      mobile: body.mobile,
      company: body.company,
      amountInr: body.amountInr ?? body.amount,
      paymentMethod: body.paymentMethod,
      piPaymentId: body.piPaymentId,
      piTxid: body.piTxid,
      customerEmail: body.customerEmail || body.email,
    });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
    }
    const status = err?.status || 500;
    const safe =
      status === 400 || status === 401 || status === 403 || status === 503
        ? err.message
        : "Could not create recharge order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export default async function handler(req, res) {
  const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  const url = `http://${req.headers.host || "localhost"}/api/recharge-orders${qs}`;

  if (req.method === "GET") {
    const request = new Request(url, { method: "GET", headers: req.headers });
    const response = await GET(request);
    const body = await response.text();
    res.status(response.status).setHeader("Content-Type", "application/json").send(body);
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }

  const bodyRead = await readNodeBodyLimited(req, BODY_MAX);
  if (!bodyRead.ok) {
    res.status(bodyRead.status).json({ ok: false, error: bodyRead.error });
    return;
  }
  const request = new Request(url, {
    method: "POST",
    headers: req.headers,
    body: bodyRead.raw.toString("utf8") || "{}",
  });
  const response = await POST(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
