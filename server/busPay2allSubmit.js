/**
 * Admin: submit Pay2All bus book after Pi approval (idempotent client_id).
 */

import { sql } from "./db.js";
import { notifyAdminNewOrder } from "./rechargeNotify.js";
import { sanitizeBookingMeta } from "./bookings.js";
import {
  pay2allClientIdForBusBooking,
  pay2allConfigured,
} from "./pay2all.js";
import { pay2allBookBus } from "./pay2allBuses.js";
import { hideProviderBrand } from "./hideProviderBrand.js";

async function loadBookingRow(bookingId) {
  const bid = String(bookingId || "")
    .trim()
    .toUpperCase()
    .slice(0, 64);
  const rows = await sql(
    `select id, booking_id, payment_id, guest_name, email, status, meta, subtitle, amount_inr, amount_pi
     from bookings where booking_id = $1 limit 1`,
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
  return { ...row, meta };
}

function parseSeatList(meta) {
  const raw = String(meta.seatNos || meta.seats || "")
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const fares = String(meta.seatFares || "")
    .split(/[,;]+/)
    .map((s) => Math.round(Number(s.trim()) || 0))
    .filter((n) => n > 0);
  return { seats: raw, fares };
}

export async function submitPay2allForBusBooking(bookingId, { fetchImpl } = {}) {
  if (!pay2allConfigured()) {
    const err = new Error("Provider is not configured.");
    err.status = 503;
    throw err;
  }

  const row = await loadBookingRow(bookingId);
  const st = String(row.status || "").toLowerCase();
  if (st === "confirmed" && row.meta?.pay2allPnr) {
    return row;
  }
  if (st === "failed" && row.meta?.pay2allClientId) {
    const err = new Error(
      "Booking already FAILED after provider submit. Mark refunded after refunding Pi.",
    );
    err.status = 409;
    throw err;
  }
  const liveTripId = String(row.meta?.liveTripId || row.meta?.pay2allTripId || "").trim();
  if (!liveTripId) {
    const err = new Error("This bus booking is not a live provider trip (catalog only).");
    err.status = 400;
    throw err;
  }

  const clientId = row.meta.pay2allClientId || pay2allClientIdForBusBooking(row.booking_id);
  const { seats, fares } = parseSeatList(row.meta);
  if (!seats.length) {
    const err = new Error("Missing seat numbers on booking meta.");
    err.status = 400;
    throw err;
  }

  const guestName = String(row.guest_name || row.meta.guest || "Passenger").slice(0, 80);
  const mobile = String(row.meta.mobile || row.meta.phone || "").slice(0, 20);
  const email = String(row.email || row.meta.email || "").slice(0, 160);
  if (!mobile || !email) {
    const err = new Error("Booking is missing passenger email or mobile.");
    err.status = 400;
    throw err;
  }

  await sql(
    `update bookings
     set meta = meta || $2::jsonb,
         updated_at = now()
     where booking_id = $1
       and (meta->>'pay2allClientId' is null or meta->>'pay2allClientId' = '')`,
    [row.booking_id, JSON.stringify(sanitizeBookingMeta({ pay2allClientId: clientId }))],
  );

  const passengers = seats.map((seat, i) => ({
    seat,
    name: guestName,
    age: Math.min(99, Math.max(1, Number(row.meta.passengerAge) || 30)),
    gender: String(row.meta.passengerGender || "Male").slice(0, 12),
    fare: fares[i] || fares[0] || Math.round(Number(row.amount_inr) / seats.length) || 1,
  }));

  try {
    const envelope = await pay2allBookBus(
      {
        tripId: liveTripId,
        boardingId: row.meta.boardingId || "BP1",
        droppingId: row.meta.droppingId || "DP1",
        email,
        mobile,
        passengers,
        clientId,
      },
      { fetchImpl },
    );
    const statusId = Number(envelope?.status_id);
    const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
    const pnr = String(data.pnr || data.PNR || "").slice(0, 40);
    const pay2allBookingId = String(data.bookingId || data.booking_id || "").slice(0, 64);
    const providerMsg = hideProviderBrand(String(envelope?.message || "").slice(0, 400));

    if (statusId !== 1 || !pnr) {
      const failMsg = providerMsg || "Provider bus book failed.";
      await sql(
        `update bookings set status = 'failed',
         meta = meta || $2::jsonb,
         subtitle = $3,
         txid = $4
         where booking_id = $1`,
        [
          row.booking_id,
          JSON.stringify(
            sanitizeBookingMeta({
              refundStatus: "pending",
              pay2allClientId: clientId,
              pay2allLastMessage: failMsg,
            }),
          ),
          `${String(row.subtitle || "").slice(0, 200)} · FAILED`,
          `pending-${row.booking_id}`,
        ],
      );
      const err = new Error(`Provider bus book failed: ${failMsg}`);
      err.status = 502;
      throw err;
    }

    const merged = sanitizeBookingMeta({
      ...row.meta,
      pay2allClientId: clientId,
      pay2allPnr: pnr,
      pay2allBookingId,
      pay2allLastMessage: providerMsg,
      adminConfirmed: true,
    });
    await sql(
      `update bookings set status = 'confirmed',
       meta = $2::jsonb,
       subtitle = $3,
       txid = $4
       where booking_id = $1`,
      [
        row.booking_id,
        JSON.stringify(merged),
        `${String(row.subtitle || "").slice(0, 200)} · CONFIRMED · PNR ${pnr}`,
        `client-${row.booking_id}`,
      ],
    );

    const updated = await loadBookingRow(bookingId);
    try {
      await notifyAdminNewOrder({
        bookingType: "bus",
        kind: "bus",
        bookingId: row.booking_id,
        orderId: row.booking_id,
        customerName: guestName,
        customerEmail: email,
        paymentMethod: "Pi",
        amountInr: Number(row.amount_inr) || 0,
        amountPi: Number(row.amount_pi) || 0,
        details: `Bus confirmed · PNR ${pnr}`,
        status: "confirmed",
        notifyCustomer: true,
      });
    } catch {
      /* fail-soft */
    }
    return updated;
  } catch (err) {
    if (Number(err?.status) === 502 || Number(err?.status) === 409) throw err;
    const failMsg = hideProviderBrand(
      (err instanceof Error ? err.message : String(err)).slice(0, 400),
      "Provider bus book failed.",
    );
    await sql(
      `update bookings set status = 'failed',
       meta = meta || $2::jsonb,
       subtitle = $3
       where booking_id = $1`,
      [
        row.booking_id,
        JSON.stringify(
          sanitizeBookingMeta({
            refundStatus: "pending",
            pay2allClientId: clientId,
            pay2allLastMessage: failMsg,
          }),
        ),
        `${String(row.subtitle || "").slice(0, 200)} · FAILED`,
      ],
    );
    const wrap = new Error(`Provider bus book failed: ${failMsg}`);
    wrap.status = 502;
    throw wrap;
  }
}