import { useCallback, useEffect, useMemo, useState } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import {
  displayAdminStatusCounts,
  isTravelBookingPending,
  pendingCountFromAdminPayload,
  readAdminStatusCounts,
  type AdminStatusCounts,
} from "../lib/adminPending";
import { TriplePrice } from "../components/TriplePrice";

type StatusFilter = "all" | "pending" | "success" | "failed";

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
  refundStatus?: string;
  tboError?: string;
  tboPnr?: string;
  tboConfirmation?: string;
};

type Props = {
  /** When set (hub mode), hide the key field and auto-load. */
  adminKey?: string;
  embedded?: boolean;
  /** Hub pending icon controls which status list is open. */
  statusFilter?: StatusFilter;
  onStatusFilterChange?: (next: StatusFilter) => void;
  /** How many hotel orders use the admin pending status. */
  onPendingCount?: (count: number) => void;
  /** Hub poll / Refresh counts bumps this so the list reloads. */
  refreshToken?: number;
};

function hotelStatusBucket(b: HotelBooking): Exclude<StatusFilter, "all"> {
  if (isTravelBookingPending(b.status)) return "pending";
  const s = String(b.status || "").toLowerCase();
  if (s === "confirmed" || s === "successful" || s === "success" || s === "completed") {
    return "success";
  }
  return "failed";
}

function formatWhen(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString();
}

function statusBadgeClass(status: string) {
  const s = String(status || "").toLowerCase();
  if (s === "pending") return "badge badge-amber";
  if (s === "failed" || s === "refund_pending" || s === "cancelled") return "badge badge-sample";
  return "badge";
}

function statusLabel(b: HotelBooking) {
  const s = String(b.status || "").trim();
  if (!s) return "—";
  const lower = s.toLowerCase();
  if (lower === "pending") return "PENDING";
  if (lower === "confirmed") return "CONFIRMED";
  if (lower === "failed") {
    return b.refundStatus ? `FAILED · ${String(b.refundStatus).toUpperCase()}` : "FAILED";
  }
  return s.toUpperCase();
}

/**
 * Admin Hotels tab: booking history with status filters.
 * List from existing /api/flight-orders/lookup?kind=hotel (no new functions).
 */
export function AdminHotelOrders({
  adminKey: keyProp,
  embedded = false,
  statusFilter: statusFilterProp,
  onStatusFilterChange,
  onPendingCount,
  refreshToken = 0,
}: Props) {
  const [adminKey, setAdminKey] = useState(() => {
    if (keyProp) return keyProp;
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [bookings, setBookings] = useState<HotelBooking[]>([]);
  const [serverCounts, setServerCounts] = useState<AdminStatusCounts | null>(null);
  const [statusFilterState, setStatusFilterState] = useState<StatusFilter>("all");
  const statusFilter = statusFilterProp ?? statusFilterState;
  function selectStatus(next: StatusFilter) {
    onStatusFilterChange?.(next);
    if (statusFilterProp === undefined) setStatusFilterState(next);
  }
  const [listError, setListError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState("");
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
      cache: "no-store",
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
      counts?: unknown;
    };
    if (!res.ok || !data.ok) {
      setBookings((prev) => {
        if (prev.length === 0) setListError(data.error || "Could not load hotel bookings.");
        return prev;
      });
      setLoaded(true);
      return;
    }
    const rows = data.bookings || [];
    setBookings(rows);
    setServerCounts(readAdminStatusCounts(data.counts));
    setLoaded(true);
    onPendingCount?.(
      pendingCountFromAdminPayload(
        data as Record<string, unknown>,
        rows.filter((b) => isTravelBookingPending(b.status)).length,
      ),
    );
  }, [adminKey, keyProp, onPendingCount]);

  useEffect(() => {
    if (embedded && (keyProp || adminKey).trim()) {
      void load();
    }
  }, [embedded, keyProp, adminKey, load, refreshToken]);

  const statusCounts = useMemo(() => {
    const counts = { all: bookings.length, pending: 0, success: 0, failed: 0 };
    for (const b of bookings) counts[hotelStatusBucket(b)] += 1;
    return displayAdminStatusCounts(serverCounts, bookings.length, counts);
  }, [bookings, serverCounts]);

  const visibleBookings = useMemo(() => {
    const filtered =
      statusFilter === "all"
        ? bookings
        : bookings.filter((b) => hotelStatusBucket(b) === statusFilter);
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [bookings, statusFilter]);

  async function confirmBooking(b: HotelBooking) {
    setActionError("");
    if (String(b.status || "").toLowerCase() !== "pending") {
      setActionError("Only pending bookings can be confirmed.");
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
          <h1>Hotel bookings</h1>
          <p>History of Pi hotel orders. Confirm only pending payments. Same admin key as flights.</p>
        </div>
      )}

      <div className={embedded ? undefined : "shell"}>
        {embedded ? <h2>Hotel bookings</h2> : null}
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
        {actionError && <p className="error-text">{actionError}</p>}

        <div
          className={`search-tabs${embedded ? " mt-085" : " mt-125"}`}
          role="tablist"
          aria-label="Hotel booking status"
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
              onClick={() => selectStatus(id)}
            >
              {label} ({statusCounts[id]})
            </button>
          ))}
        </div>

        {loaded && !listError && visibleBookings.length === 0 ? (
          <p className="pay-note mt-1">
            No {statusFilter === "all" ? "" : `${statusFilter} `}hotel bookings yet.
          </p>
        ) : null}

        <div className="listing-grid mt-1">
          {visibleBookings.map((b) => {
            const errMsg =
              b.tboError || (hotelStatusBucket(b) === "failed" ? b.details : "") || "";
            return (
              <article key={b.bookingId} className="panel">
                <div className="summary-row">
                  <span>{b.bookingId}</span>
                  <span className={statusBadgeClass(b.status)}>{statusLabel(b)}</span>
                </div>
                <div className="summary-row">
                  <span>Date / time</span>
                  <span>{formatWhen(b.createdAt)}</span>
                </div>
                <div className="summary-row">
                  <span>Type</span>
                  <span>Hotel</span>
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
                {b.tboPnr || b.tboConfirmation ? (
                  <div className="summary-row">
                    <span>PNR / conf</span>
                    <span>{b.tboPnr || b.tboConfirmation}</span>
                  </div>
                ) : null}
                {b.refundStatus ? (
                  <div className="summary-row">
                    <span>Refund</span>
                    <span>{b.refundStatus}</span>
                  </div>
                ) : null}
                {errMsg ? <p className="pay-note mt-055 error-text">{errMsg}</p> : null}
                {String(b.status || "").toLowerCase() === "pending" ? (
                  <button
                    type="button"
                    className="btn btn-primary mt-1"
                    disabled={busyId === b.bookingId}
                    onClick={() => void confirmBooking(b)}
                  >
                    {busyId === b.bookingId ? "Confirming…" : "Confirm / Approve"}
                  </button>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
