import { useCallback, useEffect, useState } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import { TriplePrice } from "../components/TriplePrice";
import { AdminFlightTickets } from "./AdminFlightTickets";

type FlightBooking = {
  bookingId: string;
  title: string;
  subtitle: string;
  guestName: string;
  email: string;
  phone?: string;
  amountInr: number;
  amountPi?: number;
  guests: number;
  paymentMethod: string;
  status: string;
  details?: string;
  createdAt: string;
};

type Props = {
  adminKey?: string;
  embedded?: boolean;
};

/**
 * Admin Flights tab: pending Pi flight bookings + ticket PDF upload.
 * Confirm only verifies Pi — never calls Pay2All book/ticket.
 */
export function AdminFlightOrders({ adminKey: keyProp, embedded = false }: Props) {
  const [adminKey, setAdminKey] = useState(() => {
    if (keyProp) return keyProp;
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [bookings, setBookings] = useState<FlightBooking[]>([]);
  const [listError, setListError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");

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
    const res = await fetch("/api/flight-orders/lookup?admin=1&kind=flight", {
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
      bookings?: FlightBooking[];
    };
    if (!res.ok || !data.ok) {
      setListError(data.error || "Could not load flight bookings.");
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

  async function confirmBooking(b: FlightBooking) {
    setActionError("");
    const key = (keyProp || adminKey).trim();
    if (!key) {
      setActionError("Admin key required.");
      return;
    }
    setBusyId(b.bookingId);
    try {
      await ensureCsrfToken();
      const res = await fetch("/api/flights", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Admin-Key": key,
          ...browserSessionHeaders(),
        },
        body: JSON.stringify({
          purpose: "admin-confirm",
          bookingId: b.bookingId,
          guestName: b.guestName,
          email: b.email,
          amountInr: b.amountInr,
          amountPi: b.amountPi,
          subtitle: `${b.subtitle || b.title} · CONFIRMED`,
          note: "Pi payment verified by admin",
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Confirm failed.");
      }
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Confirm failed.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className={embedded ? undefined : "page"}>
      {!embedded && (
        <div className="shell page-hero">
          <span className="eyebrow">Admin</span>
          <h1>Flight bookings</h1>
          <p>Verify Pi payments for pending flight orders. Same admin key as tickets.</p>
        </div>
      )}

      <div className={embedded ? undefined : "shell"}>
        {embedded ? <h2>Pending flight bookings</h2> : null}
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
              <label htmlFor="flight-admin-key">Admin key</label>
              <input
                id="flight-admin-key"
                type="password"
                autoComplete="off"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary mt-115">
              Load flight bookings
            </button>
            {listError && <p className="error-text">{listError}</p>}
          </form>
        )}

        {embedded && listError && <p className="error-text">{listError}</p>}
        {actionError && <p className="error-text">{actionError}</p>}
        {embedded && loaded && !listError && bookings.length === 0 && (
          <p className="pay-note">No flight bookings yet.</p>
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
                  {b.status === "pending" ? "PENDING" : b.status}
                </span>
              </div>
              <div className="summary-row">
                <span>Flight</span>
                <span>{b.title || "—"}</span>
              </div>
              {b.subtitle ? (
                <div className="summary-row">
                  <span>Trip</span>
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
              <div className="summary-row summary-row-stack">
                <span>Amount</span>
                <TriplePrice inr={b.amountInr} className="triple-price triple-price--end" />
              </div>
              <div className="summary-row">
                <span>Payment</span>
                <span>{b.paymentMethod || "Pi"}</span>
              </div>
              <div className="summary-row">
                <span>Created</span>
                <span>{b.createdAt ? new Date(b.createdAt).toLocaleString() : "—"}</span>
              </div>
              {b.status === "pending" ? (
                <button
                  type="button"
                  className="btn btn-primary btn-block mt-085"
                  disabled={busyId === b.bookingId}
                  onClick={() => void confirmBooking(b)}
                >
                  {busyId === b.bookingId ? "Confirming…" : "Confirm Pi payment"}
                </button>
              ) : null}
            </article>
          ))}
        </div>

        <div className="mt-125">
          <AdminFlightTickets embedded adminKey={keyProp || adminKey} />
        </div>
      </div>
    </div>
  );
}
