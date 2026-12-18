import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { cityName, hotels, type Hotel } from "../data/mock";
import {
  authenticatePi,
  connectPiForCheckout,
  formatPi,
  formatPiUsdRate,
  initialPiConnectionState,
  inrToPi,
  isPiSandbox,
  payWithSandboxDemo,
  type PiConnectionState,
} from "../lib/pi";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import {
  applyServerStatusToLocalBooking,
  fetchBookingOrderStatus,
} from "../lib/bookingStatus";
import { addBooking, makeBookingId } from "../lib/storage";
import { recallHotel } from "../lib/travelApi";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { useUsdInrRate } from "../hooks/useUsdInrRate";
import { formatDisplayPi } from "../lib/displayPrice";

type Step = "details" | "PENDING_PI_PAYMENT" | "pending" | "confirmed";

async function submitPendingHotel(body: Record<string, unknown>) {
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
  const data = (await res.json()) as { ok?: boolean; error?: string; bookingId?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Could not save pending hotel booking.");
  }
  return data;
}

function hotelStayTotal(hotel: Hotel, nights: number): number {
  const withTotal = hotel as Hotel & { totalInr?: number };
  if (typeof withTotal.totalInr === "number" && withTotal.totalInr > 0) {
    return withTotal.totalInr;
  }
  return hotel.pricePerNight * Math.max(1, nights);
}

export function HotelBook() {
  const [params] = useSearchParams();
  const usdInr = useUsdInrRate();
  const id = params.get("id") ?? "";
  const checkin = params.get("checkin") ?? "";
  const checkOut = params.get("checkout") ?? "";
  const nights = Number(params.get("nights") ?? "3");
  const adults = params.get("adults") ?? params.get("passengers") ?? params.get("guests") ?? "2";
  const children = params.get("children") ?? params.get("child") ?? "0";
  const guests = String(Number(adults) + Number(children) || Number(adults) || 2);
  const hotel = useMemo(() => recallHotel(id) || hotels.find((h) => h.id === id) || null, [id]);

  const [step, setStep] = useState<Step>("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [requests, setRequests] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [walletHint, setWalletHint] = useState("");
  const [conn, setConn] = useState<PiConnectionState>(() => initialPiConnectionState());

  const amountInr = hotel ? hotelStayTotal(hotel, nights) : 0;
  const amountPiPay = amountInr > 0 ? inrToPi(amountInr) : 0;
  const amountPiDisplay = amountInr > 0 ? formatDisplayPi(amountInr, usdInr) : "—";
  const canPayWithPi = conn.status === "ready" && conn.hasBridge;
  const canSandboxDemo = conn.status === "sandbox-fallback" || conn.status === "error";
  const isConnecting = conn.status === "connecting";

  useEffect(() => {
    if (step !== "PENDING_PI_PAYMENT") return;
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
  }, [step]);

  // After admin Approves, server status becomes confirmed — mirror into local My bookings.
  useEffect(() => {
    if (step !== "pending" || !bookingId) return;
    let cancelled = false;
    async function tick() {
      try {
        const order = await fetchBookingOrderStatus(bookingId);
        if (cancelled || !order) return;
        const next = applyServerStatusToLocalBooking(bookingId, order);
        if (next === "confirmed") setStep("confirmed");
      } catch {
        /* keep pending; try again */
      }
    }
    void tick();
    const timer = window.setInterval(tick, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [step, bookingId]);

  if (!hotel) {
    return (
      <div className="page shell empty">
        <p>Hotel not found.</p>
        <Link to="/hotels" className="btn btn-sea">
          Back to search
        </Link>
      </div>
    );
  }

  const resultsQs = new URLSearchParams({
    city: hotel.city,
    checkin,
    checkout: checkOut,
    nights: String(nights),
    adults,
    children,
    passengers: guests,
    guests,
  });

  const staySubtitle = `${cityName(hotel.city)} · ${checkin || "Flexible"}${
    checkOut ? ` → ${checkOut}` : ""
  } · ${nights} night${nights === 1 ? "" : "s"}`;

  function onDetails(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim()) {
      setError("Name and email are required.");
      return;
    }
    setStep("PENDING_PI_PAYMENT");
  }

  async function persistPending(bid: string, paymentId: string, txid: string, selected: Hotel) {
    const total = hotelStayTotal(selected, nights);
    await submitPendingHotel({
      kind: "hotel",
      bookingId: bid,
      productId: selected.id,
      title: selected.name,
      subtitle: staySubtitle,
      guestName: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      amountInr: total,
      amountPi: inrToPi(total),
      guests: Number(guests) || 1,
      nights,
      adults,
      children,
      passengers: guests,
      checkin,
      checkout: checkOut,
      requests: requests.trim(),
      paymentMethod: "Pi",
      status: "pending",
      piPaymentId: paymentId,
      piTxid: txid,
      details: staySubtitle,
    });
    addBooking({
      kind: "hotel",
      id: selected.id,
      title: selected.name,
      subtitle: `${staySubtitle} · PENDING`,
      amount: total,
      bookingId: bid,
      createdAt: new Date().toISOString(),
      guestName: name.trim(),
      email: email.trim(),
      paymentMethod: "Pi",
      status: "pending",
      meta: {
        guests,
        adults,
        children,
        nights: String(nights),
        checkin,
        checkout: checkOut,
      },
    });
    setBookingId(bid);
    setStep("pending");
  }

  async function onIHavePaid(e: FormEvent) {
    e.preventDefault();
    if (!hotel) return;
    setError("");
    setProcessing(true);
    const bid = makeBookingId();
    try {
      let paymentId = "";
      let txid = "";
      // Keep booking PENDING for admin Pi verify — do not call Pay with Pi until payment is live.
      if (canPayWithPi) {
        try {
          const session = await authenticatePi(["username", "payments", "wallet_address"]);
          setWalletHint(session.username ? `@${session.username}` : "Pi wallet connected");
          paymentId = `pi-auth-${bid}`;
        } catch {
          /* still allow pending declare */
        }
      } else {
        const payment = await payWithSandboxDemo({ amountInr: amountInr, bookingId: bid });
        paymentId = payment.paymentId || "";
        txid = payment.txid || "";
      }
      await persistPending(bid, paymentId, txid, hotel);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save pending booking.");
    } finally {
      setProcessing(false);
    }
  }

  if (step === "confirmed") {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">Hotels</span>
          <h1>Booking confirmed</h1>
          <p>Your Pi payment was verified. This booking is successful.</p>
          <Steps
            items={[
              { label: "Search", state: "done" },
              { label: "Select", state: "done" },
              { label: "Pay", state: "done" },
              { label: "Confirmed", state: "active" },
            ]}
          />
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <div className="summary-row">
              <span>Booking ID</span>
              <span>{bookingId || "—"}</span>
            </div>
            <div className="summary-row">
              <span>Hotel</span>
              <span>{hotel.name}</span>
            </div>
            <div className="summary-row">
              <span>Stay</span>
              <span>{staySubtitle}</span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={amountInr} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Status</span>
              <span className="badge">CONFIRMED</span>
            </div>
            <p className="pay-note mt-085">Saved in My bookings on this device.</p>
            <div className="btn-row mt-115">
              <Link to="/bookings" className="btn btn-sea">
                My bookings
              </Link>
              <Link to="/hotels" className="btn btn-ghost">
                Search again
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === "pending") {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">Hotels</span>
          <h1>Payment verification</h1>
          <p>Your Pi payment is PENDING. Admin will verify and confirm the booking.</p>
          <Steps
            items={[
              { label: "Search", state: "done" },
              { label: "Select", state: "done" },
              { label: "Pay", state: "done" },
              { label: "Pending", state: "active" },
            ]}
          />
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <div className="summary-row">
              <span>Booking ID</span>
              <span>{bookingId || "—"}</span>
            </div>
            <div className="summary-row">
              <span>Hotel</span>
              <span>{hotel.name}</span>
            </div>
            <div className="summary-row">
              <span>Stay</span>
              <span>{staySubtitle}</span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={amountInr} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Status</span>
              <span className="badge badge-amber">PENDING</span>
            </div>
            <p className="pay-note mt-085">
              We do not auto-confirm. This page refreshes when admin confirms your Pi payment.
            </p>
            <Link to="/hotels" className="btn btn-sea mt-115">
              Search again
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (step === "PENDING_PI_PAYMENT") {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">Hotels · Pay by Pi</span>
          <h1>
            Pay {formatPi(amountPiPay)} for {hotel.name}
          </h1>
          <p>
            {staySubtitle} · {formatPiUsdRate()} · live display {amountPiDisplay}. Status:
            PENDING_PI_PAYMENT.
          </p>
          <Steps
            items={[
              { label: "Search", state: "done" },
              { label: "Select", state: "done" },
              { label: "Pay", state: "active" },
            ]}
          />
        </div>

        <div className="shell checkout-order-top">
          <div className="panel checkout-order-panel">
            <h2>Summary</h2>
            <div className="summary-row">
              <span>Guest</span>
              <span>{name.trim()}</span>
            </div>
            <div className="summary-row">
              <span>Hotel</span>
              <span>{hotel.name}</span>
            </div>
            <div className="summary-row">
              <span>Stay</span>
              <span>{staySubtitle}</span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={amountInr} className="triple-price triple-price--end" />
            </div>
            <button type="button" className="btn btn-text mt-085" onClick={() => setStep("details")}>
              ← Back to details
            </button>
          </div>
        </div>

        <div className="shell checkout-pay-grid">
          <form className="panel checkout-pay-panel" onSubmit={onIHavePaid}>
            <h2>Pay by Pi</h2>
            <p className="pay-note">
              Pay <strong>{formatPi(amountPiPay)}</strong> to Shubham Holidays&apos; Pi merchant
              wallet via the Pi Network payment screen. {formatPiUsdRate()}.
            </p>
            <p className="pay-note mt-055">
              {walletHint
                ? `Pi session: ${walletHint}. `
                : canPayWithPi
                  ? "Pi Browser ready — "
                  : "Outside Pi Browser you can still declare payment for admin verify — "}
              Send Pi, then tap I Have Paid. Status stays PENDING until payment is confirmed. We never
              auto-confirm hotels.
            </p>
            {isPiSandbox() ? <p className="pay-note mt-055">Sandbox mode.</p> : null}
            {error ? <p className="error-text">{error}</p> : null}
            <button
              type="submit"
              className="btn btn-primary btn-pi btn-block mt-115"
              disabled={processing || isConnecting}
            >
              {processing
                ? "Saving…"
                : isConnecting
                  ? "Connecting Pi…"
                  : canPayWithPi || canSandboxDemo
                    ? "I Have Paid"
                    : "I Have Paid (declare PENDING)"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Guest details</span>
        <h1>Book your stay</h1>
        <p>{formatPiUsdRate()}</p>
        <Steps
          items={[
            { label: "Search", state: "done" },
            { label: "Select", state: "done" },
            { label: "Book", state: "active" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell book-layout">
        <form className="panel" onSubmit={onDetails}>
          <h2>Guest</h2>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="name">Lead guest name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="phone">Phone</label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="field full">
              <label htmlFor="requests">Special requests</label>
              <textarea
                id="requests"
                value={requests}
                onChange={(e) => setRequests(e.target.value)}
                placeholder="Late check-in, twin beds, quiet floor…"
              />
            </div>
          </div>
          {error ? <p className="error-text">{error}</p> : null}
          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary btn-pi">
              Continue to Pi payment
            </button>
            <Link to={`/hotels/results?${resultsQs.toString()}`} className="btn btn-ghost">
              Change hotel
            </Link>
          </div>
        </form>

        <aside className="panel">
          <h2>Stay summary</h2>
          <img src={hotel.image} alt="" className="hotel-summary-img" />
          <div className="summary-row">
            <span>Hotel</span>
            <span>{hotel.name}</span>
          </div>
          <div className="summary-row">
            <span>Location</span>
            <span>
              {hotel.area}, {cityName(hotel.city)}
            </span>
          </div>
          <div className="summary-row">
            <span>Check-in</span>
            <span>{checkin || "Flexible"}</span>
          </div>
          <div className="summary-row">
            <span>CHECK-OUT</span>
            <span>{checkOut || "—"}</span>
          </div>
          <div className="summary-row">
            <span>PASSENGER</span>
            <span>
              {adults} Adult{adults === "1" ? "" : "s"}
              {Number(children) > 0 ? `, ${children} Child${children === "1" ? "" : "ren"}` : ""}
            </span>
          </div>
          <div className="summary-row">
            <span>Nights</span>
            <span>{nights}</span>
          </div>
          <div className="summary-row summary-row-stack">
            <span>Total</span>
            <TriplePrice inr={amountInr} className="triple-price triple-price--end" />
          </div>
        </aside>
      </div>
    </div>
  );
}
