import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { Steps } from "../components/Steps";
import { TriplePrice } from "../components/TriplePrice";
import {
  authenticatePi,
  connectPiForCheckout,
  formatPi,
  formatPiUsdRate,
  initialPiConnectionState,
  inrToPi,
  isPiSandbox,
  friendlyPaymentMessage,
  payWithPi,
  payWithSandboxDemo,
  type PiConnectionState,
} from "../lib/pi";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import {
  addBooking,
  clearCart,
  getCart,
  makeBookingId,
  type CartItem,
} from "../lib/storage";

/** Persist hotel/bus as pending + send admin/customer email (mirrors flight pending-book). */
async function submitPendingTravel(body: Record<string, unknown>) {
  await ensureCsrfToken();
  const res = await fetch("/api/hotels", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...browserSessionHeaders(),
    },
    body: JSON.stringify({ purpose: "pending-book", ...body }),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Could not save pending booking.");
  }
  return data;
}

function isPendingAdminKind(kind: string) {
  return kind === "hotel" || kind === "bus";
}

function statusLabel(state: PiConnectionState): string {
  switch (state.status) {
    case "idle":
      return "Preparing";
    case "connecting":
      return "Connecting";
    case "ready":
      return "Ready";
    case "sandbox-fallback":
      return "Local demo only";
    case "error":
      return "Error";
  }
}

function statusDetail(state: PiConnectionState): string {
  switch (state.status) {
    case "idle":
      return "Preparing checkout…";
    case "connecting":
      return state.detail;
    case "ready":
      return state.hasBridge
        ? isPiSandbox()
          ? "Pi Browser ready (Testnet sandbox). You can pay with Test Pi."
          : "Pi Browser ready (Mainnet). You can pay with Pi."
        : isPiSandbox()
          ? "Pi Browser + SDK ready (Testnet sandbox), but the payment bridge did not respond."
          : "Pi Browser + SDK ready (Mainnet), but the payment bridge did not respond.";
    case "sandbox-fallback":
      return state.reason;
    case "error":
      return state.message;
  }
}

export function Checkout() {
  const navigate = useNavigate();
  const [cart, setCartState] = useState<CartItem | null>(() =>
    typeof window !== "undefined" ? getCart() : null,
  );
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [piUser, setPiUser] = useState<string>("");
  const [conn, setConn] = useState<PiConnectionState>(() => initialPiConnectionState());

  useEffect(() => {
    setCartState(getCart());
    let cancelled = false;
    (async () => {
      const next = await connectPiForCheckout((partial) => {
        if (!cancelled) setConn(partial);
      });
      if (!cancelled) setConn(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const amountPi = useMemo(() => (cart ? inrToPi(cart.amount) : 0), [cart]);

  const canPayWithPi = conn.status === "ready" && conn.hasBridge;
  const canSandboxDemo = conn.status === "sandbox-fallback" || conn.status === "error";
  const isConnecting = conn.status === "connecting";
  /** Hotels use flight-style I Have Paid / pending — no Pay with Pi CTA yet. */
  const hotelPendingOnly = cart?.kind === "hotel";

  if (!cart) {
    return (
      <div className="page shell empty">
        <BrandLogo size="lg" />
        <p>Your checkout is empty. Search a flight, hotel, bus, experience, or recharge first.</p>
        <div className="btn-row btn-row-center">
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
        </div>
      </div>
    );
  }

  async function finishBooking(
    bookingId: string,
    paymentMethod: string,
    amountPiPaid: number,
    opts: { status: "confirmed" | "demo" | "pending" | "failed"; paymentId?: string; txid?: string },
  ) {
    const guestName = cart!.meta?.guest || cart!.meta?.passenger || "Guest";
    const email = cart!.meta?.email || "guest@example.com";
    addBooking({
      ...cart!,
      bookingId,
      createdAt: new Date().toISOString(),
      guestName,
      email,
      paymentMethod,
      status: opts.status,
      meta: {
        ...cart!.meta,
        amountPi: String(amountPiPaid),
        piPaymentId: opts.paymentId || "",
        piTxid: opts.txid || "",
      },
    });
    clearCart();
    navigate(`/confirmation?id=${bookingId}`);
  }

  async function persistTravelPending(
    bookingId: string,
    amountPiPaid: number,
    opts: { paymentId?: string; txid?: string; paymentMethod?: string; status?: string },
  ) {
    if (!isPendingAdminKind(cart!.kind)) return;
    await submitPendingTravel({
      kind: cart!.kind,
      bookingId,
      productId: cart!.id,
      title: cart!.title,
      subtitle: cart!.subtitle,
      guestName: cart!.meta?.guest || cart!.meta?.passenger || "Guest",
      email: cart!.meta?.email || "",
      phone: cart!.meta?.phone || cart!.meta?.mobile || "",
      amountInr: cart!.amount,
      amountPi: amountPiPaid || inrToPi(cart!.amount),
      guests: Number(cart!.meta?.guests || cart!.meta?.passengers || 1) || 1,
      nights: Number(cart!.meta?.nights || 1) || 1,
      adults: cart!.meta?.adults || "",
      children: cart!.meta?.children || "",
      passengers: cart!.meta?.passengers || cart!.meta?.guests || "",
      checkin: cart!.meta?.checkin || "",
      checkout: cart!.meta?.checkout || "",
      date: cart!.meta?.date || "",
      from: cart!.meta?.from || "",
      to: cart!.meta?.to || "",
      requests: cart!.meta?.requests || "",
      paymentMethod: opts.paymentMethod || "Pi",
      status: opts.status || "pending",
      piPaymentId: opts.paymentId || "",
      piTxid: opts.txid || "",
      details: cart!.subtitle || cart!.title,
    });
  }

  /**
   * Hotels match flights: declare PENDING for admin Approve.
   * Do not open Pay with Pi until Pi payment is live for hotels.
   */
  async function onHotelIHavePaid(e: FormEvent) {
    e.preventDefault();
    setError("");
    setProcessing(true);
    const bookingId = makeBookingId();
    try {
      let paymentId = "";
      let txid = "";
      if (canPayWithPi) {
        try {
          const session = await authenticatePi(["username", "payments", "wallet_address"]);
          setPiUser(session.username || "Pi user");
          paymentId = `pi-auth-${bookingId}`;
        } catch {
          /* still allow pending declare */
        }
      } else {
        const payment = await payWithSandboxDemo({
          amountInr: cart!.amount,
          bookingId,
        });
        paymentId = payment.paymentId || "";
        txid = payment.txid || "";
      }
      const amountPiPaid = inrToPi(cart!.amount);
      await persistTravelPending(bookingId, amountPiPaid, {
        paymentId,
        txid,
        paymentMethod: "Pi",
        status: "pending",
      });
      await finishBooking(bookingId, "Pi", amountPiPaid, {
        status: "pending",
        paymentId,
        txid,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save pending booking.");
    } finally {
      setProcessing(false);
    }
  }

  async function onPayPi(e: FormEvent) {
    e.preventDefault();
    if (cart!.kind === "hotel") {
      await onHotelIHavePaid(e);
      return;
    }
    setError("");
    if (!canPayWithPi) {
      setError("Pi is not ready yet. Wait for Ready, or open this app in Pi Browser.");
      return;
    }
    setProcessing(true);
    const bookingId = makeBookingId();
    const memo = `Shubham Holidays · ${cart!.title}`.slice(0, 120);
    try {
      const result = await payWithPi({
        kind: cart!.kind,
        productId: cart!.id,
        guests: Number(cart!.meta?.guests || 1),
        nights: Number(cart!.meta?.nights || 1),
        memo,
        bookingId,
        guestName: cart!.meta?.guest || cart!.meta?.passenger || "Guest",
        email: cart!.meta?.email || "guest@example.com",
        title: cart!.title,
        subtitle: cart!.subtitle,
        amountInr: cart!.amount,
        meta: cart!.meta || {},
      });
      // Buses: always Pending for admin approve (completePayment also stores pending).
      // Listings/recharge keep prior confirmed/failed from the payment bridge.
      let bookingStatus: "confirmed" | "pending" | "failed" =
        result.bookingStatus === "failed"
          ? "failed"
          : isPendingAdminKind(cart!.kind)
            ? "pending"
            : result.bookingStatus === "pending"
              ? "pending"
              : "confirmed";
      if (isPendingAdminKind(cart!.kind) && bookingStatus !== "failed") {
        try {
          await persistTravelPending(bookingId, result.amountPi, {
            paymentId: result.paymentId,
            txid: result.txid,
            paymentMethod: "Pi",
            status: "pending",
          });
          bookingStatus = "pending";
        } catch (persistErr) {
          // Payment already settled — still finish locally; admin may see row from completePayment.
          console.warn(persistErr);
        }
      }
      await finishBooking(bookingId, "Pi (Mainnet)", result.amountPi, {
        status: bookingStatus,
        paymentId: result.paymentId,
        txid: result.txid,
      });
      if (bookingStatus === "failed") {
        setError(
          "Pi payment succeeded but the supplier booking failed. A refund has been marked pending — we emailed you and our team.",
        );
      }
    } catch (err) {
      setError(friendlyPaymentMessage(err));
    } finally {
      setProcessing(false);
    }
  }

  async function onSandboxDemo() {
    setError("");
    setProcessing(true);
    const bookingId = makeBookingId();
    try {
      const result = await payWithSandboxDemo({
        amountInr: cart!.amount,
        bookingId,
      });
      if (isPendingAdminKind(cart!.kind)) {
        await persistTravelPending(bookingId, result.amountPi, {
          paymentId: result.paymentId,
          paymentMethod: "Local demo",
          status: "pending",
        });
        await finishBooking(bookingId, "Local demo — not a Pi payment", result.amountPi, {
          status: "pending",
          paymentId: result.paymentId,
        });
      } else {
        await finishBooking(bookingId, "Local demo — not a Pi payment", result.amountPi, {
          status: "demo",
          paymentId: result.paymentId,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Local demo failed.");
    } finally {
      setProcessing(false);
    }
  }

  async function onRetryConnect() {
    setError("");
    const seed = initialPiConnectionState();
    setConn(seed);
    if (seed.status === "sandbox-fallback") return;
    setConn({ status: "connecting", detail: "Retrying…" });
    const next = await connectPiForCheckout(setConn);
    setConn(next);
  }

  return (
    <div className="page">
      <div className="shell page-hero checkout-hero">
        <BrandLogo size="lg" />
        <span className="eyebrow">Checkout</span>
        <h1>{hotelPendingOnly ? "Pay by Pi" : "Pay with Pi"}</h1>
        <p>
          {hotelPendingOnly
            ? `Declare Pi payment for admin verify. Amounts show as ₹, π, and $. ${formatPiUsdRate()}.`
            : `Pay with ${isPiSandbox() ? "Test Pi" : "Pi"}. Package amounts show as ₹, π, and $. Pi settles at ${formatPiUsdRate()}.`}
        </p>
        <Steps
          items={
            cart.kind === "recharge"
              ? [
                  { label: "Company", state: "done" },
                  { label: "Amount", state: "done" },
                  { label: "Pay", state: "active" },
                ]
              : [
                  { label: "Search", state: "done" },
                  { label: "Select", state: "done" },
                  { label: "Book", state: "done" },
                  { label: "Pay", state: "active" },
                ]
          }
        />
      </div>

      <div className="shell checkout-order-top">
        <div className="panel checkout-order-panel">
          <div className="checkout-aside-brand">
            <img
              src="/logo-full.png"
              alt="Shubham Holidays"
              className="order-brand-logo"
              width={200}
              height={70}
              decoding="async"
            />
          </div>
          <h2>Order</h2>
          <div className="summary-row">
            <span>Item</span>
            <span>{cart.title}</span>
          </div>
          <div className="summary-row">
            <span>Details</span>
            <span className="summary-value-wrap">{cart.subtitle}</span>
          </div>
          <div className="summary-row summary-row-stack">
            <span>Price</span>
            <TriplePrice inr={cart.amount} className="triple-price triple-price--end" />
          </div>
        </div>
      </div>

      <div className="shell checkout-pay-grid">
        <form className="panel checkout-pay-panel" onSubmit={onPayPi}>
          <h2>
            {hotelPendingOnly
              ? "Pay by Pi"
              : isPiSandbox()
                ? "Pay with Test Pi (Sandbox)"
                : "Pay with Pi"}
          </h2>

          <div className={`pi-status pi-status-${conn.status}`} role="status" aria-live="polite">
            <div className="pi-status-row">
              <span className={`badge ${conn.status === "error" ? "badge-amber" : "badge"}`}>
                {statusLabel(conn)}
              </span>
              {conn.status === "ready" && (
                <span className="badge badge-sample">
                  {isPiSandbox() ? "Testnet · Test Pi" : "Mainnet · Pi"}
                </span>
              )}
              {conn.status === "sandbox-fallback" && (
                <span className="badge badge-sample">Not a real payment</span>
              )}
            </div>
            <p>
              {hotelPendingOnly
                ? "Hotel bookings stay PENDING until admin verifies Pi payment. Same pattern as flights."
                : statusDetail(conn)}
            </p>
            {!hotelPendingOnly && (conn.status === "error" || isConnecting) && (
              <button type="button" className="btn btn-text" onClick={onRetryConnect} disabled={isConnecting}>
                {isConnecting ? "Still connecting…" : "Retry connection"}
              </button>
            )}
          </div>

          {error && <p className="error-text">{error}</p>}
          <p className="pay-note">
            {hotelPendingOnly ? (
              <>
                Send Pi, then tap I Have Paid. Payable in Pi: <strong>{formatPi(amountPi)}</strong>.
              </>
            ) : (
              <>
                Approve/complete runs on same-origin <code>/api/payments/*</code>. Payable in Pi:{" "}
                <strong>{formatPi(amountPi)}</strong>.
              </>
            )}
          </p>

          {!hotelPendingOnly && conn.status === "ready" && (
            <button
              type="button"
              className="btn btn-ghost btn-block mt-085"
              disabled={processing}
              onClick={async () => {
                setError("");
                try {
                  const session = await authenticatePi(["username", "payments", "wallet_address"]);
                  setPiUser(session.username || "Pi user");
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Pi sign-in failed.");
                }
              }}
            >
              {piUser ? `Signed in as @${piUser}` : "Sign in with Pi"}
            </button>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-pi btn-block mt-115"
            disabled={
              processing || isConnecting || (!hotelPendingOnly && !canPayWithPi)
            }
          >
            {hotelPendingOnly
              ? processing
                ? "Saving…"
                : isConnecting
                  ? "Connecting Pi…"
                  : canPayWithPi || canSandboxDemo
                    ? "I Have Paid"
                    : "I Have Paid (declare PENDING)"
              : processing && canPayWithPi
                ? "Waiting for Pi…"
                : isConnecting
                  ? "Checking Pi Browser…"
                  : canPayWithPi
                    ? isPiSandbox()
                      ? `Pay with Test Pi (${formatPi(amountPi)})`
                      : `Pay with Pi (${formatPi(amountPi)})`
                    : isPiSandbox()
                      ? "Pay with Test Pi (open in Pi Browser)"
                      : "Pay with Pi (open in Pi Browser)"}
          </button>

          {!hotelPendingOnly && canSandboxDemo && (
            <div className="demo-pay-block">
              <p className="demo-pay-warning">
                Local demo only: saves a sample booking in this browser. No Pi is charged and no real reservation is made.
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                disabled={processing}
                onClick={onSandboxDemo}
              >
                {processing
                  ? "Saving local demo…"
                  : `Try local demo (${formatPi(amountPi)}) — not a payment`}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
