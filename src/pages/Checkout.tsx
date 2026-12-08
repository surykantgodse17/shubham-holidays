import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { OfficeTiming } from "../components/OfficeTiming";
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
  payWithPi,
  payWithSandboxDemo,
  type PiConnectionState,
} from "../lib/pi";
import {
  addBooking,
  clearCart,
  getCart,
  makeBookingId,
  type CartItem,
} from "../lib/storage";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";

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

  if (!cart) {
    return (
      <div className="page shell empty">
        <BrandLogo size="lg" />
        <p>Your checkout is empty. Search a flight, hotel, experience, or recharge first.</p>
        <div className="btn-row btn-row-center">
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
    );
  }

  async function finishBooking(
    bookingId: string,
    paymentMethod: string,
    amountPiPaid: number,
    opts: { status: "confirmed" | "demo" | "pending"; paymentId?: string; txid?: string },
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

  async function onPayPi(e: FormEvent) {
    e.preventDefault();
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
      });
      await finishBooking(bookingId, "Pi (Mainnet)", result.amountPi, {
        status: "confirmed",
        paymentId: result.paymentId,
        txid: result.txid,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pi payment failed.");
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
      await finishBooking(bookingId, "Local demo — not a Pi payment", result.amountPi, {
        status: "demo",
        paymentId: result.paymentId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Local demo failed.");
    } finally {
      setProcessing(false);
    }
  }

  async function onUpiPaid() {
    setError("");
    setProcessing(true);
    const bookingId = makeBookingId();
    try {
      // Fail-soft admin email — never block the customer's pending booking.
      try {
        await ensureCsrfToken();
        await fetch("/api/recharge-orders", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...browserSessionHeaders(),
          },
          body: JSON.stringify({
            purpose: "admin-notify",
            bookingType: cart!.kind,
            kind: cart!.kind,
            serviceType: cart!.kind,
            orderId: bookingId,
            bookingId,
            productId: cart!.id,
            title: cart!.title,
            subtitle: cart!.subtitle,
            customerName: cart!.meta?.guest || cart!.meta?.passenger || "Guest",
            customerEmail: cart!.meta?.email || "",
            mobile: cart!.meta?.phone || cart!.meta?.mobile || "",
            details: `${cart!.title} · ${cart!.subtitle}`,
            amountInr: cart!.amount,
            amountPi,
            guests: Number(cart!.meta?.guests || 1),
            nights: Number(cart!.meta?.nights || 1),
            paymentMethod: "UPI QR (India)",
            status: "pending",
          }),
        });
      } catch {
        /* ignore mail errors */
      }
      await finishBooking(bookingId, "UPI QR (India)", amountPi, {
        status: "pending",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save UPI booking.");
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
        <h1>Choose payment</h1>
        <p>
          Pay with Pi or UPI QR (India). Package amounts show as ₹, π, and $. Pi settles at{" "}
          <strong>{formatPiUsdRate()}</strong>.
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
          <h2>{isPiSandbox() ? "Pay with Test Pi (Sandbox)" : "Pay with Pi"}</h2>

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
            <p>{statusDetail(conn)}</p>
            {(conn.status === "error" || isConnecting) && (
              <button type="button" className="btn btn-text" onClick={onRetryConnect} disabled={isConnecting}>
                {isConnecting ? "Still connecting…" : "Retry connection"}
              </button>
            )}
          </div>

          {error && <p className="error-text">{error}</p>}
          <p className="pay-note">
            Approve/complete runs on same-origin <code>/api/payments/*</code>. Payable in Pi:{" "}
            <strong>{formatPi(amountPi)}</strong>.
          </p>

          {conn.status === "ready" && (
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
            disabled={processing || isConnecting || !canPayWithPi}
          >
            {processing && canPayWithPi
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

          {canSandboxDemo && (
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

        <div className="panel checkout-pay-panel checkout-upi-panel">
          <h2>Pay with UPI - Indian Payment</h2>
          <p className="checkout-upi-lead">Pay with UPI QR (India)</p>
          <div className="checkout-upi-qr-wrap">
            <img
              src="/gpay-upi-qr.jpg"
              alt="UPI QR code for Shubham Holidays"
              className="checkout-upi-qr"
              width={320}
              height={305}
              decoding="async"
            />
          </div>
          <p className="checkout-upi-scan">Scan with GPay / PhonePe / Paytm</p>
          <p className="checkout-upi-brand">Shubham Holidays</p>
          <OfficeTiming className="pay-note mt-085" />
          <button
            type="button"
            className="btn btn-sea btn-block mt-1"
            disabled={processing}
            onClick={onUpiPaid}
          >
            {processing ? "Saving…" : "I Have Paid"}
          </button>
          <p className="pay-note mt-085">
            After you pay, tap I Have Paid. We will review and confirm your booking — no automatic UPI verification.
          </p>
        </div>
      </div>
    </div>
  );
}
