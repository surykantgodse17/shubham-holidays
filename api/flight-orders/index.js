/**
 * Folded flight-orders lookup + ticket (+ hotel admin list) into one serverless
 * function so Testnet 02 stays within Vercel Hobby's 12-function limit (with A2U).
 */
import {
  downloadFlightTicket,
  lookupFlightOrder,
  requireFlightTicketAdmin,
  uploadFlightTicket,
  FLIGHT_TICKET_MAX_PDF_BYTES,
} from "../../server/flightTickets.js";
import { listBookingsAdmin } from "../../server/bookings.js";
import { BODY_MAX_DEFAULT, readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
} from "../../server/security.js";

const BODY_MAX_TICKET = Math.ceil(FLIGHT_TICKET_MAX_PDF_BYTES * 1.4) + 4096;

function isTicketPath(url) {
  return url.pathname.includes("/ticket");
}

export async function GET(request) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const url = new URL(request.url);

    if (isTicketPath(url)) {
      const orderId = url.searchParams.get("orderId") || url.searchParams.get("id") || "";
      const file = await downloadFlightTicket(orderId);
      return new Response(file.bytes, {
        status: 200,
        headers: {
          "Content-Type": file.contentType,
          "Content-Disposition": `attachment; filename="${file.filename.replace(/"/g, "")}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Folded hotel admin list — stay within Hobby limit
    if (url.searchParams.get("admin") === "1") {
      requireFlightTicketAdmin(
        request.headers.get("x-admin-key") || request.headers.get("authorization"),
      );
      const kind = url.searchParams.get("kind") || "hotel";
      const data = await listBookingsAdmin({ kind });
      return Response.json({ ok: true, ...data });
    }

    const orderId = url.searchParams.get("orderId") || url.searchParams.get("id") || "";
    const data = await lookupFlightOrder(orderId);
    return Response.json({ ok: true, order: data });
  } catch (err) {
    const status = err?.status || 500;
    const safe =
      status === 400 || status === 404 || status === 401 || status === 403 || status === 503
        ? err.message
        : isTicketPath(new URL(request.url))
          ? "Could not download ticket."
          : "Could not look up order.";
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

  const url = new URL(request.url);

  if (isTicketPath(url)) {
    const csrfBlocked = requireCsrfWeb(request, browser.browserId);
    if (csrfBlocked) return csrfBlocked;
    try {
      requireFlightTicketAdmin(
        request.headers.get("x-admin-key") || request.headers.get("authorization"),
      );
      const bodyRead = await readWebBodyLimited(request, BODY_MAX_TICKET);
      if (!bodyRead.ok) return bodyRead.response;
      const body = bodyRead.text ? JSON.parse(bodyRead.text) : {};
      const result = await uploadFlightTicket({
        orderId: body.orderId || body.id,
        filename: body.filename,
        contentType: body.contentType,
        pdfBase64: body.pdfBase64 || body.pdf || body.data,
      });
      return Response.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof SyntaxError) {
        return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
      }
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
      return Response.json({ ok: false, error: safe }, { status });
    }
  }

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
  const pathOnly = String(req.url || "").split("?")[0] || "";
  const isTicket = pathOnly.includes("/ticket");
  const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  const base = isTicket ? "/api/flight-orders/ticket" : "/api/flight-orders/lookup";
  const url = `http://${req.headers.host || "localhost"}${base}${qs}`;

  if (req.method === "GET") {
    const request = new Request(url, { method: "GET", headers: req.headers });
    const response = await GET(request);
    if (response.headers.get("Content-Type")?.includes("application/pdf")) {
      const buf = Buffer.from(await response.arrayBuffer());
      res.status(response.status);
      res.setHeader("Content-Type", response.headers.get("Content-Type") || "application/pdf");
      const disp = response.headers.get("Content-Disposition");
      if (disp) res.setHeader("Content-Disposition", disp);
      res.setHeader("Cache-Control", "no-store");
      res.end(buf);
      return;
    }
    const body = await response.text();
    res.status(response.status).setHeader("Content-Type", "application/json").send(body);
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }

  const bodyRead = await readNodeBodyLimited(req, isTicket ? BODY_MAX_TICKET : BODY_MAX_DEFAULT);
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
