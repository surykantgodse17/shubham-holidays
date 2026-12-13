import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { formatINR } from "../data/mock";
import { authenticatePi, getPiAccessToken, inPiBrowser, isPiSandbox } from "../lib/pi";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";

type MyBooking = {
  source: "booking" | "recharge";
  id: string;
  bookingId: string;
  orderNo?: number;
  kind: string;
  title: string;
  subtitle: string;
  guestName?: string;
  email?: string;
  mobile?: string;
  amountInr: number;
  paymentMethod: string;
  status: string;
  createdAt?: string;
  completedAt?: string | null;
  hasTicket?: boolean;
  ticketFilename?: string;
  transactionId?: string;
};

function kindLabel(kind: string) {
  const k = kind.toLowerCase();
  if (k === "flight") return "Flight";
  if (k === "hotel") return "Hotel";
  if (k === "bus") return "Bus";
  if (k === "listing" || k === "package") return "Tour package";
  if (k === "recharge") return "Mobile recharge";
  return kind || "Booking";
}

function statusBadgeClass(status: string) {
  const s = status.toUpperCase();
  if (s === "PENDING" || s === "PENDING REVIEW") return "badge badge-amber";
  if (s === "FAILED") return "badge badge-sample";
  if (s === "DEMO") return "badge badge-sample";
  return "badge";
}

function statusLabel(b: MyBooking) {
  const s = String(b.status || "").toUpperCase();
  if (b.kind === "recharge") {
    if (s === "SUCCESSFUL") return "Successful";
    if (s === "FAILED") return "Failed";
    if (s === "PENDING") return "PENDING";
  }
  return b.status || "confirmed";
}

export function Bookings() {
  const [showFallback, setShowFallback] = useState(false);
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [piUser, setPiUser] = useState("");
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [ticketBusy, setTicketBusy] = useState("");

  const loadWithToken = useCallback(async (opts?: { email?: string; mobile?: string }) => {
    setError("");
    setBusy(true);
    try {
      await ensureCsrfToken();
      const token = getPiAccessToken();
      const params = new URLSearchParams();
      if (opts?.email?.trim()) params.set("email", opts.email.trim());
      if (opts?.mobile?.trim()) params.set("mobile", opts.mobile.trim().replace(/\D/g, ""));
      if (!token && !params.toString()) {
        throw new Error("Sign in with Pi to see your bookings.");
      }
      const qs = params.toString() ? `?${params}` : "";
      const res = await fetch(`/api/my-bookings${qs}`, {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...browserSessionHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        bookings?: MyBooking[];
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load bookings.");
      }
      setBookings(data.bookings || []);
      setLoaded(true);
      setShowFallback(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load bookings.");
      setLoaded(true);
      if (!getPiAccessToken()) setShowFallback(true);
    } finally {
      setBusy(false);
    }
  }, []);

  const ensurePiAndLoad = useCallback(async () => {
    setError("");
    setBusy(true);
    try {
      let token = getPiAccessToken();
      if (!token) {
        // Outside Pi Browser, don't block ~45s on a doomed auth prompt — show fallback.
        if (!inPiBrowser()) {
          setShowFallback(true);
          setLoaded(true);
          setBusy(false);
          setError("Open in Pi Browser or sign in with Pi to load your bookings automatically.");
          return;
        }
        const session = await authenticatePi();
        setPiUser(session.username || "Pi user");
        token = getPiAccessToken();
      }
      if (!token) {
        throw new Error("Pi sign-in required to load your bookings.");
      }
      await loadWithToken();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pi sign-in failed.");
      setLoaded(true);
      setShowFallback(true);
      setBusy(false);
    }
  }, [loadWithToken]);

  useEffect(() => {
    void ensurePiAndLoad();
  }, [ensurePiAndLoad]);

  function onFallbackLookup(e: FormEvent) {
    e.preventDefault();
    void loadWithToken({ email, mobile });
  }

  async function onDownloadTicket(bookingId: string) {
    setTicketBusy(bookingId);
    setError("");
    try {
      await ensureCsrfToken();
      const res = await fetch(`/api/flight-orders/ticket?orderId=${encodeURIComponent(bookingId)}`, {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "application/pdf,application/json",
          ...browserSessionHeaders(),
        },
      });
      if (!res.ok) {
        let msg = "Ticket PDF is not ready yet.";
        try {
          const body = (await res.json()) as { error?: string };
          if (body.error) msg = body.error;
        } catch {
          /* ignore */
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ticket-${bookingId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setTicketBusy("");
    }
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Account</span>
        <h1>My bookings</h1>
        <p>Your tour packages, flights, hotels, and mobile recharges — loaded from your Pi account.</p>
      </div>

      <div className="shell">
        <div className="panel" style={{ maxWidth: 560 }}>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void ensurePiAndLoad()}>
              {busy
                ? "Loading…"
                : getPiAccessToken()
                  ? "Refresh bookings"
                  : isPiSandbox()
                    ? "Sign in with Pi (sandbox)"
                    : "Sign in with Pi"}
            </button>
          </div>
          {piUser ? <p className="pay-note mt-085">Signed in as @{piUser}</p> : null}
          {error ? <p className="error-text">{error}</p> : null}

          {showFallback && !getPiAccessToken() ? (
            <form className="mt-125" onSubmit={onFallbackLookup}>
              <p className="pay-note">Optional fallback if Pi sign-in is unavailable:</p>
              <div className="form-grid mt-085">
                <div className="field full">
                  <label htmlFor="my-email">Email used for booking</label>
                  <input
                    id="my-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
                <div className="field full">
                  <label htmlFor="my-mobile">Mobile (recharge)</label>
                  <input
                    id="my-mobile"
                    inputMode="numeric"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="10-digit Indian mobile"
                    autoComplete="tel"
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-ghost mt-115" disabled={busy}>
                Look up by email / mobile
              </button>
            </form>
          ) : null}
        </div>

        <div className="panel mt-125">
          {busy && !loaded ? (
            <div className="empty">
              <p>Signing in with Pi and loading your bookings…</p>
            </div>
          ) : !loaded ? (
            <div className="empty">
              <p>Sign in with Pi to see your bookings automatically.</p>
            </div>
          ) : bookings.length === 0 ? (
            <div className="empty">
              <p>
                {getPiAccessToken()
                  ? "No bookings for this Pi account yet."
                  : "Sign in with Pi to see your bookings automatically."}
              </p>
              <div className="btn-row btn-row-center mt-1">
                <Link to="/flights" className="btn btn-sea">
                  Flights
                </Link>
                <Link to="/hotels" className="btn btn-ghost">
                  Hotels
                </Link>
                <Link to="/explore" className="btn btn-ghost">
                  Explore
                </Link>
                <Link to="/recharge" className="btn btn-ghost">
                  Mobile Recharge
                </Link>
              </div>
            </div>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="booking-item">
                <div>
                  <div className="btn-row btn-row-gap-sm">
                    <strong className="booking-title">{b.title}</strong>
                    <span className={statusBadgeClass(b.status)}>{statusLabel(b)}</span>
                    <span className="badge badge-sample">{kindLabel(b.kind)}</span>
                  </div>
                  <p className="ink-soft mt-035">{b.subtitle}</p>
                  <p className="ink-muted text-085 mt-025">
                    {b.source === "recharge" && b.orderNo != null
                      ? `Order No. ${b.orderNo}`
                      : b.bookingId}
                    {b.guestName ? ` · ${b.guestName}` : ""}
                    {b.createdAt
                      ? ` · ${new Date(b.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`
                      : ""}
                  </p>

                  {b.kind === "flight" ? (
                    <p className="pay-note mt-055">
                      Ticket:{" "}
                      {b.hasTicket ? (
                        <button
                          type="button"
                          className="btn-text"
                          disabled={ticketBusy === b.bookingId}
                          onClick={() => void onDownloadTicket(b.bookingId)}
                        >
                          {ticketBusy === b.bookingId ? "Downloading…" : "Download PDF"}
                        </button>
                      ) : (
                        "pending — available after admin upload"
                      )}
                    </p>
                  ) : null}

                  {b.kind === "recharge" && String(b.status).toUpperCase() === "SUCCESSFUL" ? (
                    <p className="pay-note mt-055">
                      Receipt · Transaction ID: {b.transactionId || "—"}
                      <br />
                      Once a recharge is successful, no refund will be provided.
                    </p>
                  ) : null}

                  {b.kind === "recharge" && String(b.status).toUpperCase() === "FAILED" ? (
                    <div className="mt-055">
                      <p className="recharge-hint">Recharge failed — refund process initiated.</p>
                      <p className="recharge-warning">
                        Once a recharge is successful, no refund will be provided.
                      </p>
                      <p className="recharge-hint">If a recharge fails, a refund will be issued.</p>
                    </div>
                  ) : null}

                  {b.kind === "recharge" && String(b.status).toUpperCase() === "PENDING" ? (
                    <p className="pay-note mt-055">Payment received — recharge in process.</p>
                  ) : null}
                </div>
                <div className="text-right">
                  <div className="booking-amount">{formatINR(b.amountInr)}</div>
                  <div className="booking-meta">{b.paymentMethod}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
