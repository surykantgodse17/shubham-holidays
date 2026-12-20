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
import { AdminFlightTickets } from "./AdminFlightTickets";

type StatusFilter = "all" | "pending" | "success" | "failed";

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
  tboError?: string;
  refundStatus?: string;
};

type Props = {
  adminKey?: string;
  embedded?: boolean;
  /** Hub pending icon controls which status list is open. */
  statusFilter?: StatusFilter;
  onStatusFilterChange?: (next: StatusFilter) => void;
  /** How many flight orders use the admin pending status. */
  onPendingCount?: (count: number) => void;
  /** Hub poll / Refresh counts bumps this so the list reloads. */
  refreshToken?: number;
};

function flightStatusBucket(b: FlightBooking): Exclude<StatusFilter, "all"> {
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

function statusLabel(status: string) {
  const s = String(status || "").trim();
  if (!s) return "—";
  const lower = s.toLowerCase();
  if (lower === "pending") return "PENDING";
  if (lower === "confirmed" || lower === "successful" || lower === "success" || lower === "completed") {
    return "SUCCESS";
  }
  return s.toUpperCase();
}

/**
 * Admin Flights tab: booking history with status filters + ticket PDF upload.
 * Confirm Pi only on pending — never auto Pay2All book/ticket.
 */
export function AdminFlightOrders({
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
  const [bookings, setBookings] = useState<FlightBooking[]>([]);
  const [serverCounts, setServerCounts] = useState<AdminStatusCounts | null>(null);
  const [statusFilterState, setStatusFilterState] = useState<StatusFilter>("all");
  const statusFilter = statusFilterProp ?? statusFilterState;
  function selectStatus(next: StatusFilter) {
    onStatusFilterChange?.(next);
    if (statusFilterProp === undefined) setStatusFilterState(next);
  }
  const [listError, setListError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionNote, setActionNote] = useState("");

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
      bookings?: FlightBooking[];
      counts?: unknown;
    };
    if (!res.ok || !data.ok) {
      setBookings((prev) => {
        if (prev.length === 0) setListError(data.error || "Could not load flight bookings.");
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
    for (const b of bookings) counts[flightStatusBucket(b)] += 1;
    return displayAdminStatusCounts(serverCounts, bookings.length, counts);
  }, [bookings, serverCounts]);

  const visibleBookings = useMemo(() => {
    const filtered =
      statusFilter === "all"
        ? bookings
        : bookings.filter((b) => flightStatusBucket(b) === statusFilter);
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [bookings, statusFilter]);

  async function confirmBooking(b: FlightBooking) {
    setActionError("");
    setActionNote("");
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
    const nextSubtitle = `${b.subtitle || b.title} · CONFIRMED`;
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
          subtitle: nextSubtitle,
          note: "Pi payment verified by admin",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        booking?: { status?: string };
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Confirm failed.");
      }
      const confirmedStatus = String(data.booking?.status || "confirmed");
      // Optimistic: show Success immediately even if a follow-up list reload is slow.
      setBookings((prev) =>
        prev.map((row) =>
          row.bookingId === b.bookingId
            ? { ...row, status: confirmedStatus, subtitle: nextSubtitle }
            : row,
        ),
      );
      setServerCounts((prev) =>
        prev
          ? {
              ...prev,
              pending: Math.max(0, prev.pending - 1),
              success: prev.success + 1,
            }
          : prev,
      );
      onPendingCount?.(
        Math.max(
          0,
          (serverCounts?.pending ??
            bookings.filter((row) => isTravelBookingPending(row.status)).length) - 1,
        ),
      );
      setActionNote(`${b.bookingId} marked SUCCESS (confirmed).`);
      selectStatus("success");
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
          <p>History of Pi flight orders. Confirm only pending payments. Same admin key as tickets.</p>
        </div>
      )}

      <div className={embedded ? undefined : "shell"}>
        {embedded ? <h2>Flight bookings</h2> : null}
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
        {actionNote && <p className="pay-note mt-055">{actionNote}</p>}

        <div
          className={`search-tabs${embedded ? " mt-085" : " mt-125"}`}
          role="tablist"
          aria-label="Flight booking status"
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
            No {statusFilter === "all" ? "" : `${statusFilter} `}flight bookings yet.
          </p>
        ) : null}

        <div className="listing-grid mt-1">
          {visibleBookings.map((b) => {
            const errMsg = b.tboError || (flightStatusBucket(b) === "failed" ? b.details : "") || "";
            return (
              <article key={b.bookingId} className="panel">
                <div className="summary-row">
                  <span>{b.bookingId}</span>
                  <span className={statusBadgeClass(b.status)}>{statusLabel(b.status)}</span>
                </div>
                <div className="summary-row">
                  <span>Date / time</span>
                  <span>{formatWhen(b.createdAt)}</span>
                </div>
                <div className="summary-row">
                  <span>Type</span>
                  <span>Flight</span>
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
                {b.phone ? (
                  <div className="summary-row">
                    <span>Phone</span>
                    <span>{b.phone}</span>
                  </div>
                ) : null}
                <div className="summary-row summary-row-stack">
                  <span>Amount</span>
                  <TriplePrice inr={b.amountInr} className="triple-price triple-price--end" />
                </div>
                <div className="summary-row">
                  <span>Payment</span>
                  <span>{b.paymentMethod || "Pi"}</span>
                </div>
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
                    className="btn btn-primary btn-block mt-085"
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

        <div className="mt-125">
          <AdminFlightTickets embedded adminKey={keyProp || adminKey} />
        </div>
      </div>
    </div>
  );
}
