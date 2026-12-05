/**
 * Admin ticket PDF upload + public lookup/download by Order ID (booking_id).
 */

import crypto from "node:crypto";
import { sql } from "./db.js";

const MAX_PDF_BYTES = 1_800_000; // ~1.8 MB raw PDF (base64 stays under Vercel body limits)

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

function normalizeOrderId(orderId) {
  return String(orderId || "")
    .trim()
    .toUpperCase()
    .slice(0, 64);
}

export async function lookupFlightOrder(orderId) {
  const bid = normalizeOrderId(orderId);
  if (!bid) {
    const err = new Error("Enter an Order ID.");
    err.status = 400;
    throw err;
  }

  const rows = await sql(
    `select booking_id, kind, title, subtitle, guest_name, status,
            amount_inr, amount_usd, amount_pi, created_at,
            ticket_filename, ticket_uploaded_at,
            (ticket_pdf is not null) as has_ticket
     from bookings
     where booking_id = $1
     limit 1`,
    [bid],
  );
  const row = rows[0];
  if (!row) {
    const err = new Error("Order not found. Check the Order ID from your payment confirmation.");
    err.status = 404;
    throw err;
  }

  return {
    orderId: row.booking_id,
    kind: row.kind,
    title: row.title,
    subtitle: row.subtitle,
    guestName: row.guest_name,
    status: row.status,
    amountInr: Number(row.amount_inr) || 0,
    amountUsd: Number(row.amount_usd) || 0,
    amountPi: Number(row.amount_pi) || 0,
    createdAt: row.created_at,
    hasTicket: Boolean(row.has_ticket),
    ticketFilename: row.ticket_filename || "",
    ticketUploadedAt: row.ticket_uploaded_at || null,
  };
}

export async function uploadFlightTicket({ orderId, filename, contentType, pdfBase64 }) {
  const bid = normalizeOrderId(orderId);
  if (!bid) {
    const err = new Error("Missing Order ID.");
    err.status = 400;
    throw err;
  }

  const existing = await sql(`select id, kind from bookings where booking_id = $1 limit 1`, [bid]);
  if (!existing[0]) {
    const err = new Error("Order not found.");
    err.status = 404;
    throw err;
  }

  const b64 = String(pdfBase64 || "").replace(/^data:application\/pdf;base64,/i, "").trim();
  if (!b64) {
    const err = new Error("Missing PDF data.");
    err.status = 400;
    throw err;
  }

  let buf;
  try {
    buf = Buffer.from(b64, "base64");
  } catch {
    const err = new Error("Invalid PDF encoding.");
    err.status = 400;
    throw err;
  }
  if (!buf.length || buf.length > MAX_PDF_BYTES) {
    const err = new Error(`PDF must be between 1 byte and ${Math.floor(MAX_PDF_BYTES / 1024)} KB.`);
    err.status = 413;
    throw err;
  }
  // PDF magic
  if (buf.slice(0, 4).toString("utf8") !== "%PDF") {
    const err = new Error("File must be a PDF.");
    err.status = 400;
    throw err;
  }

  const safeName = String(filename || `ticket-${bid}.pdf`)
    .replace(/[^\w.\-()+ ]+/g, "_")
    .slice(0, 120);
  const ctype = String(contentType || "application/pdf").slice(0, 80);

  await sql(
    `update bookings
     set ticket_pdf = $2,
         ticket_filename = $3,
         ticket_content_type = $4,
         ticket_uploaded_at = now()
     where booking_id = $1`,
    [bid, buf, safeName || `ticket-${bid}.pdf`, ctype || "application/pdf"],
  );

  return {
    orderId: bid,
    filename: safeName || `ticket-${bid}.pdf`,
    bytes: buf.length,
    uploadedAt: new Date().toISOString(),
  };
}

export async function downloadFlightTicket(orderId) {
  const bid = normalizeOrderId(orderId);
  if (!bid) {
    const err = new Error("Missing Order ID.");
    err.status = 400;
    throw err;
  }

  const rows = await sql(
    `select booking_id, ticket_pdf, ticket_filename, ticket_content_type
     from bookings
     where booking_id = $1
     limit 1`,
    [bid],
  );
  const row = rows[0];
  if (!row) {
    const err = new Error("Order not found.");
    err.status = 404;
    throw err;
  }
  if (!row.ticket_pdf) {
    const err = new Error("Ticket PDF is not ready yet. Please check again later.");
    err.status = 404;
    throw err;
  }

  const buf = Buffer.isBuffer(row.ticket_pdf)
    ? row.ticket_pdf
    : Buffer.from(row.ticket_pdf);

  return {
    orderId: row.booking_id,
    filename: row.ticket_filename || `ticket-${bid}.pdf`,
    contentType: row.ticket_content_type || "application/pdf",
    bytes: buf,
  };
}

export const FLIGHT_TICKET_MAX_PDF_BYTES = MAX_PDF_BYTES;
