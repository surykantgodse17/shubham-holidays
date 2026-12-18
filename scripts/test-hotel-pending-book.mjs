/**
 * Local repro: hotel pending-book → admin confirm → status confirmed.
 * Mirrors flight approve path; no Pay with Pi / PAY2ALL_WALLET_READY.
 */
import assert from "node:assert/strict";
import {
  savePendingClientBooking,
  updateBookingByBookingId,
  listBookingsAdmin,
  loadBookingByBookingId,
} from "../server/bookings.js";

const bid = `SH-HTL-${Date.now().toString(36).toUpperCase()}`;

const saved = await savePendingClientBooking({
  bookingId: bid,
  kind: "hotel",
  productId: "h-test",
  title: "Test Hotel Mumbai",
  subtitle: "Mumbai · 2026-12-20 → 2026-12-22 · 2 nights",
  guestName: "Test Guest",
  email: "test@example.com",
  amountInr: 12000,
  amountPi: 0.02,
  guests: 2,
  nights: 2,
  paymentMethod: "Pi",
  status: "pending",
  details: "Mumbai · 2 nights",
  meta: { phone: "9999999999", checkin: "2026-12-20", checkout: "2026-12-22" },
});
assert.equal(saved.duplicate, false, "should insert");

const before = await loadBookingByBookingId(bid);
assert.equal(String(before.status).toLowerCase(), "pending", "starts pending");
assert.equal(String(before.kind).toLowerCase(), "hotel", "kind hotel");

const updated = await updateBookingByBookingId(bid, {
  status: "confirmed",
  subtitle: "Mumbai · 2 nights · CONFIRMED",
  metaPatch: { adminConfirmed: true, adminNote: "Pi payment verified" },
});
assert.equal(updated.status, "confirmed", "update returns confirmed");

const after = await loadBookingByBookingId(bid);
assert.equal(String(after.status).toLowerCase(), "confirmed", "row is confirmed");

const list = await listBookingsAdmin({ kind: "hotel", limit: 50 });
const row = list.bookings.find((b) => b.bookingId === bid);
assert.ok(row, "listed");
assert.equal(String(row.status).toLowerCase(), "confirmed", "admin list shows confirmed");

console.log("OK", { bid, status: row.status, kind: row.kind, subtitle: row.subtitle });
