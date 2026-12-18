import { browserSessionHeaders, ensureCsrfToken } from "./csrf";
import { updateBooking, type BookingRecord } from "./storage";

export type ServerBookingStatus = {
  orderId: string;
  status: string;
  subtitle?: string;
  title?: string;
};

/** True when server status means admin-approved / successful booking. */
export function isBookingSuccessStatus(status: unknown): boolean {
  const s = String(status || "").toLowerCase();
  return s === "confirmed" || s === "successful" || s === "success" || s === "completed";
}

/**
 * Public order lookup (same endpoint as ticket download).
 * Works for flight / hotel / bus rows keyed by booking_id.
 */
export async function fetchBookingOrderStatus(
  bookingId: string,
): Promise<ServerBookingStatus | null> {
  const id = String(bookingId || "")
    .trim()
    .toUpperCase();
  if (!id) return null;
  await ensureCsrfToken();
  const res = await fetch(`/api/flight-orders/lookup?orderId=${encodeURIComponent(id)}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...browserSessionHeaders(),
    },
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    order?: ServerBookingStatus;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.order) return null;
  return data.order;
}

/**
 * If the server row is confirmed/success, mirror that into local My bookings.
 * Returns the patched local status, or null when still pending / unknown.
 */
export function applyServerStatusToLocalBooking(
  bookingId: string,
  order: ServerBookingStatus,
): BookingRecord["status"] | null {
  if (!isBookingSuccessStatus(order.status)) return null;
  const subtitle = String(order.subtitle || "").trim();
  updateBooking(bookingId, {
    status: "confirmed",
    ...(subtitle ? { subtitle } : {}),
  });
  return "confirmed";
}
