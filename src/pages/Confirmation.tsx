import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { CatalogTriplePrice } from "../components/CatalogTriplePrice";
import { formatINR } from "../data/mock";
import { formatPi, formatPiUsdRate } from "../lib/pi";
import { getBookings } from "../lib/storage";

export function Confirmation() {
  const [params] = useSearchParams();
  const id = params.get("id") ?? "";
  const booking = useMemo(() => getBookings().find((b) => b.bookingId === id), [id]);

  if (!booking) {
    return (
      <div className="page shell empty">
        <p>Booking not found. It may have been cleared from this browser.</p>
        <Link to="/bookings" className="btn btn-sea">
          View bookings
        </Link>
      </div>
    );
  }

  const isDemo = booking.status === "demo";
  const isPending = booking.status === "pending";

  return (
    <div className="page">
      <div className="shell confirm-wrap">
        <BrandLogo size="lg" />
        <div className="check" aria-hidden>
          {isDemo ? "i" : isPending ? "…" : "✓"}
        </div>
        <h1>
          {isDemo ? "Local demo saved" : isPending ? "Booking received" : "Booking confirmed"}
        </h1>
        <p>
          {isDemo ? (
            <>
              Reference <strong>{booking.bookingId}</strong> · sample only in this browser · not a Pi
              payment or real reservation
            </>
          ) : isPending ? (
            <>
              Reference <strong>{booking.bookingId}</strong> · pending review · {formatPiUsdRate()}
            </>
          ) : (
            <>
              Reference <strong>{booking.bookingId}</strong> · saved in this browser ·{" "}
              {formatPiUsdRate()}
            </>
          )}
        </p>

        {isDemo && (
          <p className="sample-banner confirm-demo-banner">
            <span className="badge badge-sample">Demo</span>
            No Pi was charged and no supplier booking was created. Open in Pi Browser to pay for real.
          </p>
        )}
        {isPending && (
          <p className="sample-banner confirm-demo-banner">
            <span className="badge badge-amber">Pending</span>
            Our team will confirm your booking shortly. A confirmation email is sent when available.
          </p>
        )}

        <div className="panel confirm-panel">
          <div className="summary-row">
            <span>Item</span>
            <span>{booking.title}</span>
          </div>
          <div className="summary-row">
            <span>Details</span>
            <span className="summary-value-wrap">{booking.subtitle}</span>
          </div>
          <div className="summary-row">
            <span>Guest</span>
            <span>{booking.guestName}</span>
          </div>
          <div className="summary-row">
            <span>Payment</span>
            <span>{booking.paymentMethod}</span>
          </div>
          <div className="summary-row">
            <span>Status</span>
            <span>{isDemo ? "demo (local only)" : booking.status}</span>
          </div>
          {booking.kind === "bus" ? (
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <CatalogTriplePrice
                inr={booking.amount}
                className="triple-price triple-price--end"
              />
            </div>
          ) : (
            <>
              <div className="summary-row">
                <span>Catalog (INR)</span>
                <span>{formatINR(booking.amount)}</span>
              </div>
              {booking.meta?.amountPi ? (
                <div className="summary-row">
                  <span>{isDemo ? "Demo Pi amount" : "Paid in Pi"}</span>
                  <span>{formatPi(Number(booking.meta.amountPi))}</span>
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="btn-row btn-row-center">
          <Link to="/bookings" className="btn btn-sea">
            My bookings
          </Link>
          <Link to="/" className="btn btn-ghost">
            Back home
          </Link>
        </div>
      </div>
    </div>
  );
}
