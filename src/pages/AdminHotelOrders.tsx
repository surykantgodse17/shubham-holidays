import { useCallback, useEffect, useState } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import { TriplePrice } from "../components/TriplePrice";

type HotelBooking = {
  bookingId: string;
  title: string;
  subtitle: string;
  guestName: string;
  email: string;
  phone?: string;
  amountInr: number;
  amountPi?: number;
  guests: number;
  nights: number;
  paymentMethod: string;
  status: string;
  details?: string;
  createdAt: string;
};

type Props = {
  /** When set (hub mode), hide the key field and auto-load. */
  adminKey?: string;
  embedded?: boolean;
};

/**
 * Minimal admin list of hotel bookings from Postgres.
 * Auth: X-Admin-Key = FLIGHT_TICKET_ADMIN_KEY.
 */
export function AdminHotelOrders({ adminKey: keyProp, embedded = false }: Props) {
  const [adminKey, setAdminKey] = useState(() => {
    if (keyProp) return keyProp;
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [bookings, setBookings] = useState<HotelBooking[]>([]);
  const [listError, setListError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (keyProp) setAdminKey(keyProp);
  }, [keyProp]);

  const load = useCallback(async () => {
    setListError("");
    const key = (keyProp || adminKey).trim();
    if (!key) {
      setListError("Enter the admin key.");
      return;
    }
    try {
      sessionStorage.setItem("sh_flight_admin_key", key);
    } catch {
      /* ignore */
    }
    await ensureCsrfToken();
    const res = await fetch("/api/flight-orders/lookup?admin=1&kind=hotel", {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "X-Admin-Key": key,
        ...browserSessionHeaders(),
      },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      bookings?: HotelBooking[];
    };
    if (!res.ok || !data.ok) {
      setListError(data.error || "Could not load hotel bookings.");
      setLoaded(true);
      return;
    }
    setBookings(data.bookings || []);
    setLoaded(true);
  }, [adminKey, keyProp]);

  useEffect(() => {
    if (embedded && (keyProp || adminKey).trim()) {
      void load();
    }
  }, [embedded, keyProp, adminKey, load]);

  return (
    <div className={embedded ? undefined : "page"}>
      {!embedded && (
        <div className="shell page-hero">
          <span className="eyebrow">Admin</span>
          <h1>Hotel bookings</h1>
          <p>Recent hotel orders. Same admin key as flights.</p>
        </div>
      )}

      <div className={embedded ? undefined : "shell"}>
        {!embedded && (
          <form
            className="panel"
            style={{ maxWidth: 520 }}
            onSubmit={(e) => {
              e.preventDefault();
              void load();
            }}
          >
            <div className="field full">
              <label htmlFor="hotel-admin-key">Admin key</label>
              <input
                id="hotel-admin-key"
                type="password"
                autoComplete="off"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary mt-115">
              Load hotel bookings
            </button>
            {listError && <p className="error-text">{listError}</p>}
          </form>
        )}

        {embedded && listError && <p className="error-text">{listError}</p>}
        {embedded && loaded && !listError && bookings.length === 0 && (
          <p className="pay-note">No hotel bookings yet.</p>
        )}

        <div className={`listing-grid${embedded ? "" : " mt-125"}`}>
          {bookings.map((b) => (
            <article key={b.bookingId} className="panel">
              <div className="summary-row">
                <span>{b.bookingId}</span>
                <span
                  className={`badge ${
                    b.status === "pending"
                      ? "badge-amber"
                      : b.status === "failed"
                        ? "badge-sample"
                        : "badge"
                  }`}
                >
                  {b.status === "failed" ? "failed — refund pending" : b.status}
                </span>
              </div>
              <div className="summary-row">
                <span>Hotel</span>
                <span>{b.title || "—"}</span>
              </div>
              {b.subtitle ? (
                <div className="summary-row">
                  <span>Stay</span>
                  <span>{b.subtitle}</span>
                </div>
              ) : null}
              <div className="summary-row">
                <span>Guest</span>
                <span>{b.guestName || "—"}</span>
              </div>
              <div className="summary-row">
                <span>Email</span>
                <span>{b.email || "—"}</span>
              </div>
              {b.phone ? (
                <div className="summary-row">
                  <span>Phone</span>
                  <span>{b.phone}</span>
                </div>
              ) : null}
              <div className="summary-row">
                <span>Guests / nights</span>
                <span>
                  {b.guests} / {b.nights}
                </span>
              </div>
              <div className="summary-row summary-row-stack">
                <span>Amount</span>
                <TriplePrice inr={b.amountInr} className="triple-price triple-price--end" />
              </div>
              <div className="summary-row">
                <span>Payment</span>
                <span>{b.paymentMethod || "—"}</span>
              </div>
              <div className="summary-row">
                <span>Created</span>
                <span>{b.createdAt ? new Date(b.createdAt).toLocaleString() : "—"}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
