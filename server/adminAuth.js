/**
 * Shared admin key check (FLIGHT_TICKET_ADMIN_KEY).
 */
import crypto from "node:crypto";

function adminKey() {
  return String(process.env.FLIGHT_TICKET_ADMIN_KEY || process.env.ADMIN_TICKET_SECRET || "").trim();
}

export function requireFlightTicketAdmin(headerValue) {
  const expected = adminKey();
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
