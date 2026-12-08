/**
 * Customer-scoped booking list for My Bookings.
 * Match by Pi uid and/or booking email / recharge mobile (server-side only).
 */

import { sql } from "./db.js";

function normalizeEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .slice(0, 160);
}

function normalizeMobile(value) {
  return String(value || "")
    .replace(/\D/g, "")
    .slice(0, 15);
}

function looksLikeEmail(value) {
  const e = normalizeEmail(value);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !e.endsWith(".local");
}

/**
 * @param {{ piUid?: string, email?: string, mobile?: string, limit?: number }} input
 */
export async function listMyBookings(input = {}) {
  const piUid = String(input.piUid || "").trim().slice(0, 120);
  const email = normalizeEmail(input.email);
  const mobile = normalizeMobile(input.mobile);
  const emailOk = looksLikeEmail(email);
  const mobileOk = /^[6-9]\d{9}$/.test(mobile);

  if (!piUid && !emailOk && !mobileOk) {
    const err = new Error("Sign in with Pi, or enter the email or mobile used for your booking.");
    err.status = 400;
    throw err;
  }

  const lim = Math.min(100, Math.max(1, Number(input.limit) || 50));

  const bookingClauses = [];
  const bookingParams = [];
  if (piUid) {
    bookingParams.push(piUid);
    bookingClauses.push(`pi_uid = $${bookingParams.length}`);
  }
  if (emailOk) {
    bookingParams.push(email);
    bookingClauses.push(`lower(trim(email)) = $${bookingParams.length}`);
  }
  // Mobile is not a first-class bookings column; match guest phone in meta when provided.
  if (mobileOk) {
    bookingParams.push(mobile);
    bookingClauses.push(
      `(coalesce(meta->>'phone','') = $${bookingParams.length} OR coalesce(meta->>'mobile','') = $${bookingParams.length})`,
    );
  }
  bookingParams.push(lim);

  const bookingRows = await sql(
    `select booking_id, kind, product_id, title, subtitle, guest_name, email,
            amount_inr, amount_pi, guests, nights, payment_method, status, meta,
            created_at, ticket_filename, ticket_uploaded_at,
            (ticket_pdf is not null) as has_ticket
     from bookings
     where (${bookingClauses.join(" OR ")})
     order by created_at desc
     limit $${bookingParams.length}`,
    bookingParams,
  );

  const rechargeClauses = [];
  const rechargeParams = [];
  if (piUid) {
    rechargeParams.push(piUid);
    rechargeClauses.push(`pi_uid = $${rechargeParams.length}`);
  }
  if (emailOk) {
    rechargeParams.push(email);
    rechargeClauses.push(`lower(trim(customer_email)) = $${rechargeParams.length}`);
  }
  if (mobileOk) {
    rechargeParams.push(mobile);
    rechargeClauses.push(`mobile = $${rechargeParams.length}`);
  }
  rechargeParams.push(lim);

  const rechargeRows = await sql(
    `select order_no, mobile, company, amount_inr, payment_method, status,
            transaction_id, customer_email, created_at, completed_at
     from recharge_orders
     where (${rechargeClauses.join(" OR ")})
     order by created_at desc
     limit $${rechargeParams.length}`,
    rechargeParams,
  );

  const items = [];

  for (const row of bookingRows) {
    let meta = row.meta;
    if (typeof meta === "string") {
      try {
        meta = JSON.parse(meta);
      } catch {
        meta = {};
      }
    }
    if (!meta || typeof meta !== "object") meta = {};
    const kind = String(row.kind || "listing");
    items.push({
      source: "booking",
      id: row.booking_id,
      bookingId: row.booking_id,
      kind,
      title: row.title || "",
      subtitle: row.subtitle || "",
      guestName: row.guest_name || "",
      email: row.email || "",
      amountInr: Number(row.amount_inr) || 0,
      amountPi: Number(row.amount_pi) || 0,
      paymentMethod: row.payment_method || "Pi",
      status: row.status || "confirmed",
      createdAt: row.created_at,
      hasTicket: Boolean(row.has_ticket),
      ticketFilename: row.ticket_filename || "",
      ticketUploadedAt: row.ticket_uploaded_at || null,
      phone: meta.phone || meta.mobile || "",
    });
  }

  for (const row of rechargeRows) {
    const status = String(row.status || "PENDING").toUpperCase();
    items.push({
      source: "recharge",
      id: `recharge-${row.order_no}`,
      bookingId: `Order No. ${row.order_no}`,
      orderNo: Number(row.order_no),
      kind: "recharge",
      title: `${row.company} prepaid recharge`,
      subtitle: `Mobile ${row.mobile}`,
      guestName: row.mobile || "",
      email: row.customer_email || "",
      mobile: row.mobile || "",
      amountInr: Number(row.amount_inr) || 0,
      amountPi: 0,
      paymentMethod: row.payment_method || "Pi",
      status,
      transactionId: row.transaction_id || "",
      createdAt: row.created_at,
      completedAt: row.completed_at || null,
      hasTicket: false,
    });
  }

  items.sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });

  return {
    bookings: items.slice(0, lim),
    matchedBy: {
      piUid: Boolean(piUid),
      email: emailOk,
      mobile: mobileOk,
    },
  };
}
