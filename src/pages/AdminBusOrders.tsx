import { useCallback, useEffect, useMemo, useState } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import { CatalogTriplePrice } from "../components/CatalogTriplePrice";

type BusBooking = {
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

type StatusFilter = "all" | "pending" | "success" | "failed";

type Props = {
  adminKey?: string;
  embedded?: boolean;
};

function statusBucket(b: BusBooking): Exclude<StatusFilter, "all"> {
  const s = String(b.status || "").toLowerCase();
  if (s === "pending") return "pending";
  if (s === "rejected" || s === "failed") return "failed";
  return "success";
}

function statusBadgeClass(status: string) {
  const s = String(status || "").toLowerCase();
  if (s === "pending") return "badge badge-amber";
  if (s === "rejected" || s === "failed") return "badge badge-sample";
  return "badge";
}

/**
 * Admin list of bus bookings from Postgres (kind=bus).
 * Auth: X-Admin-Key = FLIGHT_TICKET_ADMIN_KEY. Approve / reject pending rows.
 */
export function AdminBusOrders({ adminKey: keyProp, embedded = false }: Props) {
  const [adminKey, setAdminKey] = useState(() => {
    if (keyProp) return keyProp;
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [bookings, setBookings] = useState<BusBooking[]>([]);
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    if (keyProp) setAdminKey(keyProp);
  }, [keyProp]);

  const load = useCallback(async () => {
    setListError("");
    setActionError("");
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
    const res = await fetch("/api/flight-orders/lookup?admin=1&kind=bus", {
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
      bookings?: BusBooking[];
    };
    if (!res.ok || !data.ok) {
      setListError(data.error || "Could not load bus bookings.");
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

  const statusCounts = useMemo(() => {
    const counts = { all: bookings.length, pending: 0, success: 0, failed: 0 };
    for (const b of bookings) counts[statusBucket(b)] += 1;
    return counts;
  }, [bookings]);

  const visible = useMemo(() => {
    if (statusFilter === "all") return bookings;
    return bookings.filter((b) => statusBucket(b) === statusFilter);
  }, [bookings, statusFilter]);

  async function decide(b: BusBooking, decision: "confirm" | "reject") {
    setActionError("");
    if (String(b.status || "").toLowerCase() !== "pending") {
      setActionError("Only pending bookings can be updated.");
      return;
    }
    const key = (keyProp || adminKey).trim();
    if (!key) {
      setActionError("Admin key required.");
      return;
    }
    setBusyId(b.bookingId);
    try {
      await ensureCsrfToken();
      const purpose = decision === "reject" ? "bus-admin-reject" : "bus-admin-confirm";
      const res = await fetch("/api/hotels", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Admin-Key": key,
          ...browserSessionHeaders(),
        },
        body: JSON.stringify({
          purpose,
          bookingId: b.bookingId,
          guestName: b.guestName,
          email: b.email,
          amountInr: b.amountInr,
          amountPi: b.amountPi,
          subtitle: `${b.subtitle || b.title} · ${decision === "reject" ? "REJECTED" : "CONFIRMED"}`,
          note:
            decision === "reject"
              ? "Rejected by admin"
              : "Pi payment verified by admin",
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `${decision} failed.`);
      }
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `${decision} failed.`);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className={embedded ? undefined : "page"}>
      {!embedded && (
        <div className="shell page-hero">
          <span className="eyebrow">Admin</span>
          <h1>Bus bookings</h1>
          <p>Approve or reject pending bus orders. Same admin key as hotels.</p>
        </div>
      )}

      <div className={embedded ? undefined : "shell"}>
        {embedded ? <h2>Bus bookings</h2> : null}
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
              <label htmlFor="bus-admin-key">Admin key</label>
              <input
                id="bus-admin-key"
                type="password"
                autoComplete="off"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary mt-115">
              Load bus bookings
            </button>
            {listError && <p className="error-text">{listError}</p>}
          </form>
        )}

        {embedded && listError && <p className="error-text">{listError}</p>}
        {actionError && <p className="error-text">{actionError}</p>}

        <div
          className={`search-tabs${embedded ? " mt-085" : " mt-125"}`}
          role="tablist"
          aria-label="Bus booking status"
        >
          {(
            [
              ["all", "All"],
              ["pending", "Pending"],
              ["success", "Success"],
              ["failed", "Failed"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={statusFilter === id}
              onClick={() => setStatusFilter(id)}
            >
              {label} ({statusCounts[id]})
            </button>
          ))}
        </div>

        {loaded && !listError && visible.length === 0 ? (
          <p className="pay-note mt-1">
            No {statusFilter === "all" ? "" : `${statusFilter} `}bus bookings yet.
          </p>
        ) : null}

        <div className="listing-grid mt-1">
          {visible.map((b) => (
            <article key={b.bookingId} className="panel">
              <div className="summary-row">
                <span>{b.bookingId}</span>
                <span className={statusBadgeClass(b.status)}>{b.status}</span>
              </div>
              <div className="summary-row">
                <span>Coach</span>
                <span>{b.title || "—"}</span>
              </div>
              {b.subtitle ? (
                <div className="summary-row">
                  <span>Trip</span>
                  <span>{b.subtitle}</span>
                </div>
              ) : null}
              <div className="summary-row">
                <span>Passenger</span>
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
                <span>Seats</span>
                <span>{b.guests}</span>
              </div>
              <div className="summary-row summary-row-stack">
                <span>Amount</span>
                <CatalogTriplePrice
                  inr={b.amountInr}
                  className="triple-price triple-price--end"
                />
              </div>
              <div className="summary-row">
                <span>Payment</span>
                <span>{b.paymentMethod || "—"}</span>
              </div>
              <div className="summary-row">
                <span>Created</span>
                <span>{b.createdAt ? new Date(b.createdAt).toLocaleString() : "—"}</span>
              </div>
              {String(b.status || "").toLowerCase() === "pending" ? (
                <div className="btn-row mt-1">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busyId === b.bookingId}
                    onClick={() => void decide(b, "confirm")}
                  >
                    {busyId === b.bookingId ? "Updating…" : "Approve"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={busyId === b.bookingId}
                    onClick={() => void decide(b, "reject")}
                  >
                    Reject
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
