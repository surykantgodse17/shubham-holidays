import { lookupFlightOrder, requireFlightTicketAdmin } from "../../server/flightTickets.js";
import { listBookingsAdmin } from "../../server/bookings.js";
import { BODY_MAX_DEFAULT, readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  rateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  sameAppOriginWeb,
} from "../../server/security.js";

export async function GET(request) {
  const url = new URL(request.url);
  const isAdmin = url.searchParams.get("admin") === "1";

  // Admin lists share the payment limiter (verified admin key is exempt).
  // Public orderId lookup must use the search limiter — same as recharge order poll —
  // so customers can refresh status after admin Approve without hitting PAY_MAX.
  if (isAdmin) {
    const limited = await paymentRateLimitWeb(request);
    if (limited) return limited;
  } else {
    const limited = await rateLimitWeb(request);
    if (limited) return limited;
  }
  const forbidden = isAdmin ? requireAppOriginWeb(request) : sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    // Folded hotel admin list — stay within Vercel Hobby 12-function limit
    if (isAdmin) {
      requireFlightTicketAdmin(
        request.headers.get("x-admin-key") || request.headers.get("authorization"),
      );
      const kind = url.searchParams.get("kind") || "hotel";
      const data = await listBookingsAdmin({ kind });
      return Response.json(
        { ok: true, ...data },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const orderId = url.searchParams.get("orderId") || url.searchParams.get("id") || "";
    const data = await lookupFlightOrder(orderId);
    return Response.json({ ok: true, order: data });
  } catch (err) {
    const status = err?.status || 500;
    const safe =
      status === 400 || status === 404 || status === 401 || status === 403 || status === 503
        ? err.message
        : "Could not look up order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export async function POST(request) {
  // Public POST lookup — search limiter (not payment abuse bucket).
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = sameAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const bodyRead = await readWebBodyLimited(request, BODY_MAX_DEFAULT);
    if (!bodyRead.ok) return bodyRead.response;
    const body = bodyRead.text ? JSON.parse(bodyRead.text) : {};
    const data = await lookupFlightOrder(body.orderId || body.id || "");
    return Response.json({ ok: true, order: data });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
    }
    const status = err?.status || 500;
    const safe =
      status === 400 || status === 404 || status === 401 || status === 403 || status === 503
        ? err.message
        : "Could not look up order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export default async function handler(req, res) {
  const bodyRead =
    req.method === "POST" || req.method === "PUT"
      ? await readNodeBodyLimited(req, BODY_MAX_DEFAULT)
      : { ok: true, raw: Buffer.alloc(0) };
  if (!bodyRead.ok) {
    res.status(bodyRead.status).json({ ok: false, error: bodyRead.error });
    return;
  }
  const qs =
    req.method === "GET" && req.url?.includes("?")
      ? req.url.slice(req.url.indexOf("?"))
      : "";
  const url = `http://${req.headers.host || "localhost"}/api/flight-orders/lookup${qs}`;
  const request = new Request(url, {
    method: req.method,
    headers: req.headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : bodyRead.raw.toString("utf8") || "{}",
  });
  const response = req.method === "GET" ? await GET(request) : await POST(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
