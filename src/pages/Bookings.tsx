import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatCatalogPi } from "../lib/pi";
import {
  applyServerStatusToLocalBooking,
  fetchBookingOrderStatus,
} from "../lib/bookingStatus";
import { getBookings, type BookingRecord } from "../lib/storage";

function bookingStatusLabel(b: BookingRecord) {
  if (b.status === "demo") return "demo (local)";
  if (b.status === "pending") {
    return b.kind === "recharge" ? "PENDING" : "pending review";
  }
  if (b.status === "failed") {
    return b.kind === "recharge" ? "FAILED — refund pending" : "failed — refund pending";
  }
  if (b.status === "confirmed") {
    if (b.kind === "recharge") return "SUCCESSFUL";
    if (b.kind === "flight") return "confirmed";
  }
  return b.status;
}

export function Bookings() {
  const [tick, setTick] = useState(0);
  const bookings = useMemo(() => {
    void tick;
    return getBookings();
  }, [tick]);

  // Pending travel rows stay pending in localStorage until we re-read server status
  // after admin Approve (recharge already polls its own order endpoint).
  useEffect(() => {
    const pendingTravel = getBookings().filter(
      (b) => b.status === "pending" && (b.kind === "flight" || b.kind === "hotel" || b.kind === "bus"),
    );
    if (pendingTravel.length === 0) return;
    let cancelled = false;
    async function refresh() {
      let changed = false;
      for (const row of pendingTravel) {
        try {
          const order = await fetchBookingOrderStatus(row.bookingId);
          if (cancelled || !order) continue;
          if (applyServerStatusToLocalBooking(row.bookingId, order) === "confirmed") {
            changed = true;
          }
        } catch {
          /* keep local pending */
        }
      }
      if (!cancelled && changed) setTick((t) => t + 1);
    }
    void refresh();
    const id = window.setInterval(refresh, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [tick]);

  function clearAll() {
    localStorage.removeItem("shubham-holidays-bookings");
    setTick((t) => t + 1);
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Account</span>
        <h1>My bookings</h1>
        <p>Bookings stored locally in this browser. Demo entries are not real reservations.</p>
      </div>

      <div className="shell">
        <div className="panel">
          {bookings.length === 0 ? (
            <div className="empty">
              <p>No bookings yet. Search a flight, hotel, bus, experience, or recharge to get started.</p>
              <div className="btn-row btn-row-center mt-1">
                <Link to="/flights" className="btn btn-sea">
                  Flights
                </Link>
                <Link to="/hotels" className="btn btn-ghost">
                  Hotels
                </Link>
                <Link to="/buses" className="btn btn-ghost">
                  Buses
                </Link>
                <Link to="/explore" className="btn btn-ghost">
                  Explore
                </Link>
                <Link to="/recharge" className="btn btn-ghost">
                  Mobile Recharge
                </Link>
                <Link to="/recharge/dth" className="btn btn-ghost">
                  DTH Recharge
                </Link>
              </div>
            </div>
          ) : (
            <>
              {bookings.map((b: BookingRecord) => (
                <div key={b.bookingId} className="booking-item">
                  <div>
                    <div className="btn-row btn-row-gap-sm">
                      <strong className="booking-title">{b.title}</strong>
                      <span
                        className={`badge ${
                          b.status === "demo"
                            ? "badge-sample"
                            : b.status === "pending"
                              ? "badge-amber"
                              : b.status === "failed"
                                ? "badge-sample"
                                : "badge"
                        }`}
                      >
                        {bookingStatusLabel(b)}
                      </span>
                      <span className="badge badge-sample">{b.kind}</span>
                    </div>
                    <p className="ink-soft mt-035">{b.subtitle}</p>
                    <p className="ink-muted text-085 mt-025">
                      {b.bookingId} · {b.guestName} ·{" "}
                      {new Date(b.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="booking-amount">{formatCatalogPi(b.amount)}</div>
                    <div className="booking-meta">{b.paymentMethod}</div>
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn-ghost mt-1" onClick={clearAll}>
                Clear local bookings
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
