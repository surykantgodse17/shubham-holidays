/**
 * Admin-only one-shot mail probe. Sends exactly one hardcoded message.
 * Recipient, subject, From, and Reply-To are not taken from the request.
 * Uses the same FLIGHT_TICKET_ADMIN_KEY / ADMIN_TICKET_SECRET check as other admin APIs.
 * Does not import the ticket/DB modules so GET /api/health stays independent of the database.
 */

import crypto from "node:crypto";
import { sendAdminTestMail } from "./rechargeNotify.js";

function configuredAdminKey() {
  return String(process.env.FLIGHT_TICKET_ADMIN_KEY || process.env.ADMIN_TICKET_SECRET || "").trim();
}

function requireAdminKey(headerValue) {
  const expected = configuredAdminKey();
  if (!expected) {
    const err = new Error("Ticket admin is not configured. Set FLIGHT_TICKET_ADMIN_KEY on the server.");
    err.status = 503;
    throw err;
  }
  const raw = String(headerValue || "").trim();
  const provided = raw.replace(/^Bearer\s+/i, "").trim();
  if (!provided) {
    const err = new Error("Missing admin key.");
    err.status = 401;
    throw err;
  }
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    const err = new Error("Invalid admin key.");
    err.status = 403;
    throw err;
  }
}

function headerValue(headers, name) {
  if (!headers) return "";
  if (typeof headers.get === "function") return headers.get(name) || "";
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] || "";
  return raw || "";
}

export function adminKeyFromHeaders(headers) {
  return headerValue(headers, "x-admin-key") || headerValue(headers, "authorization");
}

export function isAdminMailTestRequest(urlLike) {
  try {
    const url = new URL(String(urlLike || ""), "http://localhost");
    if (url.searchParams.get("mailTest") === "1") return true;
    return url.pathname.replace(/\/+$/, "") === "/api/admin/mail-test";
  } catch {
    return false;
  }
}

export async function handleAdminTestMail(headers) {
  requireAdminKey(adminKeyFromHeaders(headers));
  try {
    const sent = await sendAdminTestMail();
    return {
      ok: true,
      sent: true,
      to: "shubhamholidays01@gmail.com",
      subject: "SHUBHAM HOLIDAYS test mail",
      id: sent.id || "",
    };
  } catch (err) {
    const wrapped = new Error(err instanceof Error ? err.message : "Could not send test mail.");
    wrapped.status = 502;
    throw wrapped;
  }
}

export function adminTestMailError(err) {
  const status = Number(err?.status || 0);
  if (status === 401 || status === 403 || status === 503) {
    return { status, error: err.message };
  }
  const message = err instanceof Error ? err.message : "Could not send test mail.";
  return { status: 502, error: message.slice(0, 240) };
}
