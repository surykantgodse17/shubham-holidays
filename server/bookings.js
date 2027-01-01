/**
 * Persist confirmed Pi Mainnet bookings (payment id, txid, catalog line, guest).
 */

import crypto from "node:crypto";
import { sql } from "./db.js";
import { notifyAdminNewOrder } from "./rechargeNotify.js";
import { hideProviderBrand } from "./hideProviderBrand.js";

/** Cap client-supplied booking meta to avoid unbounded JSON storage. */
export const BOOKING_META_MAX_BYTES = 2048;
const META_MAX_KEYS = 24;
const META_KEY_MAX = 64;
const META_STRING_MAX = 500;

export function sanitizeBookingMeta(meta) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return {};
  const out = {};
  let count = 0;
  for (const [rawKey, value] of Object.entries(meta)) {
    if (count >= META_MAX_KEYS) break;
    const key = String(rawKey || "").trim().slice(0, META_KEY_MAX);
    if (!key) continue;
    if (value == null) continue;
    if (typeof value === "string") {
      out[key] = value.slice(0, META_STRING_MAX);
      count += 1;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      out[key] = value;
      count += 1;
    } else if (typeof value === "boolean") {
      out[key] = value;
      count += 1;
    }
    // Nested objects/arrays intentionally dropped.
  }
  let json = JSON.stringify(out);
  if (json.length <= BOOKING_META_MAX_BYTES) return out;
  // Drop keys until under the byte cap.
  const keys = Object.keys(out);
  while (keys.length && json.length > BOOKING_META_MAX_BYTES) {
    delete out[keys.pop()];
    json = JSON.stringify(out);
  }
  return out;
}

export async function saveConfirmedBooking({
  bookingId,
  paymentId,
  txid,
  piUid,
  order,
  guestName,
  email,
  title,
  subtitle,
  meta,
  status = "confirmed",
}) {
  const id = crypto.randomBytes(16).toString("hex");
  const bid = String(bookingId || order?.bookingId || "").trim().slice(0, 64);
  const payId = String(paymentId || "").trim();
  const tx = String(txid || "").trim();
  if (!bid || !payId || !tx) {
    const err = new Error("Missing booking or payment identifiers.");
    err.status = 400;
    throw err;
  }

  const existing = await sql(
    `select id, payment_id, meta from bookings where payment_id = $1 or booking_id = $2 limit 1`,
    [payId, bid],
  );
  if (existing[0]) {
    const safeMeta = sanitizeBookingMeta(meta);
    const st = String(status || "confirmed").slice(0, 40) || "confirmed";
    let prevMeta = existing[0].meta;
    if (typeof prevMeta === "string") {
      try {
        prevMeta = JSON.parse(prevMeta);
      } catch {
        prevMeta = {};
      }
    }
    if (!prevMeta || typeof prevMeta !== "object") prevMeta = {};
    const merged = sanitizeBookingMeta({ ...prevMeta, ...safeMeta });
    await sql(
      `update bookings set payment_id = $2, txid = $3, pi_uid = $4, status = $5, meta = $6::jsonb
       where id = $1`,
      [existing[0].id, payId, tx, String(piUid || ""), st, JSON.stringify(merged)],
    );
    return {
      id: existing[0].id,
      bookingId: bid,
      paymentId: payId,
      txid: tx,
      status: st,
      duplicate: true,
    };
  }

  const safeMeta = sanitizeBookingMeta(meta);
  const st = String(status || "confirmed").slice(0, 40) || "confirmed";

  const kind = String(order?.kind || "");
  const amountInr = Number(order?.amountInr || 0) || 0;
  const amountPi = Number(order?.amountPi || 0) || 0;
  const guest = String(guestName || "Guest").slice(0, 120);
  const mail = String(email || "").slice(0, 160);
  const bookTitle = String(title || order?.title || "").slice(0, 200);
  const bookSubtitle = String(subtitle || "").slice(0, 300);

  await sql(
    `insert into bookings
      (id, booking_id, payment_id, txid, pi_uid, kind, product_id, title, subtitle,
       guest_name, email, amount_inr, amount_usd, amount_pi, guests, nights, memo,
       payment_method, status, meta)
     values
      ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20::jsonb)`,
    [
      id,
      bid,
      payId,
      tx,
      String(piUid || ""),
      kind,
      String(order?.productId || ""),
      bookTitle,
      bookSubtitle,
      guest,
      mail,
      // Always persist catalog/order INR — never trust client-supplied amountInr.
      amountInr,
      Number(order?.amountUsd || 0) || 0,
      amountPi,
      Number(order?.guests || 1) || 1,
      Number(order?.nights || 1) || 1,
      String(order?.memo || "").slice(0, 120),
      "Pi",
      st,
      JSON.stringify(safeMeta),
    ],
  );

  // Fail-soft: never block a confirmed booking if admin mail fails.
  try {
    await notifyAdminNewOrder({
      bookingType: kind,
      kind,
      orderId: bid,
      bookingId: bid,
      customerName: guest,
      customerEmail: mail,
      mobile: String(safeMeta.phone || safeMeta.mobile || "").slice(0, 20),
      details: [
        bookTitle,
        bookSubtitle,
        st === "failed" ? `refund_pending: ${safeMeta.tboError || safeMeta.refundReason || ""}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      amountInr,
      amountPi,
      paymentMethod: "Pi",
      status: st,
    });
  } catch {
    /* ignore */
  }

  return { id, bookingId: bid, paymentId: payId, txid: tx, status: st, duplicate: false };
}

/** Merge meta + status after TBO fulfill / refund path. */
export async function updateBookingStatus(paymentId, { status, metaPatch }) {
  const payId = String(paymentId || "").trim();
  if (!payId) return null;
  const rows = await sql(`select id, meta, status from bookings where payment_id = $1 limit 1`, [payId]);
  const row = rows[0];
  if (!row) return null;
  let meta = row.meta;
  if (typeof meta === "string") {
    try {
      meta = JSON.parse(meta);
    } catch {
      meta = {};
    }
  }
  if (!meta || typeof meta !== "object") meta = {};
  const merged = sanitizeBookingMeta({ ...meta, ...(metaPatch || {}) });
  const st = String(status || row.status || "confirmed").slice(0, 40);
  await sql(`update bookings set status = $2, meta = $3::jsonb where id = $1`, [
    row.id,
    st,
    JSON.stringify(merged),
  ]);
  return { id: row.id, status: st, meta: merged };
}

export async function loadBookingByBookingId(bookingId) {
  const bid = String(bookingId || "")
    .trim()
    .toUpperCase()
    .slice(0, 64);
  const rows = await sql(
    `select booking_id, kind, status, meta, guest_name, email, amount_inr, amount_pi, subtitle
     from bookings where booking_id = $1 limit 1`,
    [bid],
  );
  const row = rows[0];
  if (!row) return null;
  let meta = row.meta;
  if (typeof meta === "string") {
    try {
      meta = JSON.parse(meta);
    } catch {
      meta = {};
    }
  }
  return { ...row, meta: meta || {} };
}

/** Admin confirm pending client booking by booking_id (catalog or post-submit). */
export async function updateBookingByBookingId(bookingId, { status, metaPatch, subtitle }) {
  const bid = String(bookingId || "")
    .trim()
    .toUpperCase()
    .slice(0, 64);
  if (!bid) {
    const err = new Error("bookingId is required.");
    err.status = 400;
    throw err;
  }
  const rows = await sql(
    `select id, booking_id, payment_id, meta, status, subtitle from bookings where booking_id = $1 limit 1`,
    [bid],
  );
  const row = rows[0];
  if (!row) {
    const err = new Error("Booking not found.");
    err.status = 404;
    throw err;
  }
  let meta = row.meta;
  if (typeof meta === "string") {
    try {
      meta = JSON.parse(meta);
    } catch {
      meta = {};
    }
  }
  if (!meta || typeof meta !== "object") meta = {};
  const merged = sanitizeBookingMeta({ ...meta, ...(metaPatch || {}) });
  const st = String(status || row.status || "confirmed").slice(0, 40);
  const nextSubtitle =
    subtitle != null ? String(subtitle).slice(0, 300) : String(row.subtitle || "").slice(0, 300);
  await sql(`update bookings set status = $2, meta = $3::jsonb, subtitle = $4, txid = $5 where id = $1`, [
    row.id,
    st,
    JSON.stringify(merged),
    nextSubtitle,
    st === "confirmed" ? `client-${bid}` : `pending-${bid}`,
  ]);
  return {
    id: row.id,
    bookingId: row.booking_id,
    paymentId: row.payment_id,
    status: st,
    meta: merged,
  };
}

/**
 * Persist client pending bookings (hotel/flight) so admin can list them.
 * Fail-soft callers should wrap; unique on payment_id = client-<method>-<bookingId>.
 */
export async function savePendingClientBooking({
  bookingId,
  kind,
  productId,
  title,
  subtitle,
  guestName,
  email,
  amountInr,
  amountPi,
  amountUsd,
  guests,
  nights,
  paymentMethod,
  status,
  meta,
  details,
}) {
  const bid = String(bookingId || "")
    .trim()
    .toUpperCase()
    .slice(0, 64);
  const k = String(kind || "")
    .trim()
    .toLowerCase()
    .slice(0, 40);
  if (!bid || (k !== "hotel" && k !== "flight" && k !== "listing" && k !== "bus")) {
    return { skipped: true };
  }

  const method = String(paymentMethod || "Pi").slice(0, 80);
  const payId = `client-${method.replace(/\s+/g, "-").slice(0, 24)}-${bid}`.slice(0, 120);
  const st = String(status || "pending").slice(0, 40) || "pending";
  const tx = st === "confirmed" ? `client-${bid}` : `pending-${bid}`;

  const existing = await sql(`select id from bookings where booking_id = $1 or payment_id = $2 limit 1`, [
    bid,
    payId,
  ]);
  if (existing[0]) {
    return { id: existing[0].id, bookingId: bid, paymentId: payId, duplicate: true };
  }

  const safeMeta = sanitizeBookingMeta({
    ...(meta && typeof meta === "object" ? meta : {}),
    details: details || "",
  });
  const id = crypto.randomBytes(16).toString("hex");
  const guest = String(guestName || "Guest").slice(0, 120);
  const mail = String(email || "").slice(0, 160);
  const bookTitle = String(title || details || "").slice(0, 200);
  const bookSubtitle = String(subtitle || "").slice(0, 300);

  await sql(
    `insert into bookings
      (id, booking_id, payment_id, txid, pi_uid, kind, product_id, title, subtitle,
       guest_name, email, amount_inr, amount_usd, amount_pi, guests, nights, memo,
       payment_method, status, meta)
     values
      ($1,$2,$3,$4,'',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'',$16,$17,$18::jsonb)`,
    [
      id,
      bid,
      payId,
      tx,
      k,
      String(productId || "").slice(0, 120),
      bookTitle,
      bookSubtitle,
      guest,
      mail,
      Number(amountInr) || 0,
      Number(amountUsd) || 0,
      Number(amountPi) || 0,
      Number(guests) || 1,
      Number(nights) || 1,
      method,
      st,
      JSON.stringify(safeMeta),
    ],
  );

  return { id, bookingId: bid, paymentId: payId, duplicate: false };
}

function travelAdminStatusBucket(status) {
  const s = String(status || "").toLowerCase();
  if (s === "pending") return "pending";
  if (s === "confirmed" || s === "successful" || s === "success" || s === "completed") {
    return "success";
  }
  return "failed";
}

async function countBookingsAdmin(kind) {
  const counts = { all: 0, pending: 0, success: 0, failed: 0 };
  const rows = await sql(
    `select status, count(*)::int as n
     from bookings
     where kind = $1
     group by status`,
    [kind],
  );
  for (const row of rows) {
    const n = Number(row.n) || 0;
    counts.all += n;
    counts[travelAdminStatusBucket(row.status)] += n;
  }
  return counts;
}

/** Admin list of hotel (or other kind) bookings — newest first. */
export async function listBookingsAdmin({ kind = "hotel", limit = 200 } = {}) {
  const k = String(kind || "hotel")
    .trim()
    .toLowerCase()
    .slice(0, 40);
  const lim = Math.min(200, Math.max(1, Number(limit) || 200));
  const rows = await sql(
    `select booking_id, kind, product_id, title, subtitle, guest_name, email,
            amount_inr, amount_pi, guests, nights, payment_method, status, meta,
            created_at
     from bookings
     where kind = $1
     order by created_at desc
     limit $2`,
    [k, lim],
  );
  const counts = await countBookingsAdmin(k);
  return {
    counts,
    bookings: rows.map((row) => {
      let meta = row.meta;
      if (typeof meta === "string") {
        try {
          meta = JSON.parse(meta);
        } catch {
          meta = {};
        }
      }
      if (!meta || typeof meta !== "object") meta = {};
      return {
        bookingId: row.booking_id,
        kind: row.kind,
        productId: row.product_id || "",
        title: row.title || "",
        subtitle: row.subtitle || "",
        guestName: row.guest_name || "",
        email: row.email || "",
        amountInr: Number(row.amount_inr) || 0,
        amountPi: Number(row.amount_pi) || 0,
        guests: Number(row.guests) || 1,
        nights: Number(row.nights) || 1,
        paymentMethod: row.payment_method || "",
        status: row.status || "",
        phone: meta.phone || meta.mobile || "",
        details: meta.details || "",
        refundStatus: meta.refundStatus || "",
        tboPnr: meta.tboPnr || "",
        tboConfirmation: meta.tboConfirmation || "",
        tboError: meta.tboError || "",
        pay2allPnr: meta.pay2allPnr || "",
        pay2allLastMessage: hideProviderBrand(meta.pay2allLastMessage || ""),
        createdAt: row.created_at,
      };
    }),
  };
}
