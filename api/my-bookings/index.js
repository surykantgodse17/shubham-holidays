/**
 * Customer My Bookings — scoped by Pi uid and/or email / mobile.
 */
import { listMyBookings } from "../../server/myBookings.js";
import { requirePiCaller } from "../../server/payments.js";
import {
  paymentRateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
} from "../../server/security.js";

export async function GET(request) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const url = new URL(request.url);
    let piUid = "";
    const auth = request.headers.get("authorization") || "";
    if (/^Bearer\s+/i.test(auth)) {
      try {
        const caller = await requirePiCaller(auth, request.headers.get("host") || "");
        piUid = caller.uid || "";
      } catch (err) {
        // Invalid Pi token — still allow email/mobile lookup below.
        if (!url.searchParams.get("email") && !url.searchParams.get("mobile")) {
          const status = err?.status || 401;
          return Response.json(
            { ok: false, error: err?.message || "Pi sign-in required." },
            { status },
          );
        }
      }
    }

    if (!piUid && !url.searchParams.get("email") && !url.searchParams.get("mobile")) {
      return Response.json(
        { ok: false, error: "Sign in with Pi to see your bookings." },
        { status: 401 },
      );
    }

    const data = await listMyBookings({
      piUid,
      email: url.searchParams.get("email") || "",
      mobile: url.searchParams.get("mobile") || "",
    });
    return Response.json({ ok: true, ...data });
  } catch (err) {
    const status = err?.status || 500;
    const safe =
      status === 400 || status === 401 || status === 403 || status === 503
        ? err.message
        : "Could not load bookings.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }
  const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  const url = `http://${req.headers.host || "localhost"}/api/my-bookings${qs}`;
  const request = new Request(url, { method: "GET", headers: req.headers });
  const response = await GET(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
