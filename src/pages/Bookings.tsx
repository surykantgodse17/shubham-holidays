import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatCatalogPi } from "../lib/pi";
import { getBookings, type BookingRecord } from "../lib/storage";

export function Bookings() {
  const [tick, setTick] = useState(0);
  const bookings = useMemo(() => {
    void tick;
    return getBookings();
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
                        {b.status === "demo"
                          ? "demo (local)"
                          : b.status === "pending"
                            ? b.kind === "recharge"
                              ? "PENDING"
                              : "pending review"
                            : b.status === "failed"
                              ? b.kind === "recharge"
                                ? "FAILED — refund pending"
                                : "failed — refund pending"
                              : b.status === "confirmed" && b.kind === "recharge"
                                ? "SUCCESSFUL"
                                : b.status}
                      </span>
                      <span className="badge badge-sample">{b.kind}</span>
                    </div>
                    <p className="ink-soft mt-035">{b.subtitle}</p>
                    <p className="ink-muted text-085 mt-025">
                      {b.bookingId} · {b.guestName} · {new Date(b.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="booking-amount">
                      {formatCatalogPi(b.amount)}
                    </div>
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
