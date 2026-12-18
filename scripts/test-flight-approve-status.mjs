/**
 * Local repro: pending flight → admin confirm → status must be confirmed.
 */
import assert from "node:assert/strict";
import {
  savePendingClientBooking,
  updateBookingByBookingId,
  listBookingsAdmin,
  loadBookingByBookingId,
} from "../server/bookings.js";

const bid = `SH-TEST-${Date.now().toString(36).toUpperCase()}`;

const saved = await savePendingClientBooking({
  bookingId: bid,
  kind: "flight",
  productId: "f-test",
  title: "Test Air TA101",
  subtitle: "Delhi → Mumbai",
  guestName: "Test Guest",
  email: "test@example.com",
  amountInr: 5000,
  amountPi: 0.01,
  guests: 1,
  paymentMethod: "Pi",
  status: "pending",
  details: "Delhi → Mumbai",
  meta: { phone: "9999999999", airline: "Test Air", flightNo: "TA101" },
});
assert.equal(saved.duplicate, false, "should insert");

const before = await loadBookingByBookingId(bid);
assert.equal(String(before.status).toLowerCase(), "pending", "starts pending");

const updated = await updateBookingByBookingId(bid, {
  status: "confirmed",
  subtitle: "Delhi → Mumbai · CONFIRMED",
  metaPatch: { adminConfirmed: true, adminNote: "Pi payment verified" },
});
assert.equal(updated.status, "confirmed", "update returns confirmed");

const after = await loadBookingByBookingId(bid);
assert.equal(String(after.status).toLowerCase(), "confirmed", "row is confirmed");

const list = await listBookingsAdmin({ kind: "flight", limit: 50 });
const row = list.bookings.find((b) => b.bookingId === bid);
assert.ok(row, "listed");
assert.equal(String(row.status).toLowerCase(), "confirmed", "admin list shows confirmed");

console.log("OK", { bid, status: row.status, subtitle: row.subtitle });
