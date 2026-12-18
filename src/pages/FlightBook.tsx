import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { cityName, flights, type Flight } from "../data/mock";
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
import { recallFlight } from "../lib/travelApi";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { useUsdInrRate } from "../hooks/useUsdInrRate";
import { formatDisplayPi } from "../lib/displayPrice";

type TravelerGender = "male" | "female";
type Step = "details" | "PENDING_PI_PAYMENT" | "pending" | "confirmed";

async function submitPendingFlight(body: Record<string, unknown>) {
  await ensureCsrfToken();
  const res = await fetch("/api/flights", {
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
    throw new Error(data.error || "Could not save pending flight booking.");
  }
  return data;
}

export function FlightBook() {
  const [params] = useSearchParams();
  const usdInr = useUsdInrRate();
  const id = params.get("id") ?? "";
  const date = params.get("date") ?? "";
  const returnDate = params.get("return") || params.get("returnDate") || "";
  const adults = params.get("adults") || params.get("guests") || "1";
  const children = params.get("children") || "0";
  const infants = params.get("infants") || "0";
  const cabinClass = params.get("cabin") || params.get("cabinClass") || "Economy";
  const guests = Math.max(1, Number(adults) || 1);

  const flight = useMemo(
    () => recallFlight(id) || flights.find((f) => f.id === id) || null,
    [id],
  );

  const [step, setStep] = useState<Step>("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<TravelerGender>("male");
  const [bookingId, setBookingId] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [walletHint, setWalletHint] = useState("");
  const [conn, setConn] = useState<PiConnectionState>(() => initialPiConnectionState());

  const amountInr = flight?.price ?? 0;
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
    const id = window.setInterval(tick, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [step, bookingId]);

  if (!flight) {
    return (
      <div className="page shell empty">
        <p>Flight not found.</p>
        <Link to="/flights" className="btn btn-sea">
          Back to search
        </Link>
      </div>
    );
  }

  const resultsQs = new URLSearchParams({
    from: flight.from,
    to: flight.to,
    date: date || "",
    adults: String(guests),
    children,
    infants,
    cabin: cabinClass,
    guests: String(guests),
  });
  if (returnDate) resultsQs.set("return", returnDate);

  function onDetails(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim()) {
      setError("Name and email are required.");
      return;
    }
    setStep("PENDING_PI_PAYMENT");
  }

  async function persistPending(bid: string, paymentId: string, txid: string, selected: Flight) {
    const subtitle = `${cityName(selected.from)} → ${cityName(selected.to)} · ${date}${
      returnDate ? ` · return ${returnDate}` : ""
    } · ${selected.airline} ${selected.flightNo}${selected.fareName ? ` · ${selected.fareName}` : ""}`;
    await submitPendingFlight({
      bookingId: bid,
      productId: selected.id,
      title: `${selected.airline} ${selected.flightNo}`,
      subtitle,
      guestName: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      amountInr: selected.price,
      amountPi: inrToPi(selected.price),
      guests,
      paymentMethod: "Pi",
      status: "pending",
      airline: selected.airline,
      flightNo: selected.flightNo,
      from: selected.from,
      to: selected.to,
      departDate: date,
      returnDate,
      cabinClass: selected.cabin || cabinClass,
      resultIndex: selected.resultIndex || "",
      traceId: selected.traceId || "",
      sample: Boolean(selected.sample),
      piPaymentId: paymentId,
      piTxid: txid,
      details: subtitle,
      gender,
      fareName: selected.fareName || "",
    });
    addBooking({
      kind: "flight",
      id: selected.id,
      title: `${selected.airline} ${selected.flightNo}`,
      subtitle: `${subtitle} · PENDING`,
      amount: selected.price,
      bookingId: bid,
      createdAt: new Date().toISOString(),
      guestName: name.trim(),
      email: email.trim(),
      paymentMethod: "Pi",
      status: "pending",
      meta: {
        from: selected.from,
        to: selected.to,
        departDate: date,
      },
    });
    setBookingId(bid);
    setStep("pending");
  }

  async function onIHavePaid(e: FormEvent) {
    e.preventDefault();
    if (!flight) return;
    setError("");
    setProcessing(true);
    const bid = makeBookingId();
    try {
      let paymentId = "";
      let txid = "";
      // Keep booking PENDING for admin Pi verify — do not auto-call provider book/ticket.
      if (canPayWithPi) {
        try {
          const session = await authenticatePi(["username", "payments", "wallet_address"]);
          setWalletHint(session.username ? `@${session.username}` : "Pi wallet connected");
          paymentId = `pi-auth-${bid}`;
        } catch {
          /* still allow pending declare */
        }
      } else {
        const payment = await payWithSandboxDemo({ amountInr: flight.price, bookingId: bid });
        paymentId = payment.paymentId || "";
        txid = payment.txid || "";
      }
      await persistPending(bid, paymentId, txid, flight);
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
          <span className="eyebrow">Flights</span>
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
              <span>Flight</span>
              <span>
                {flight.airline} {flight.flightNo}
              </span>
            </div>
            <div className="summary-row">
              <span>Route</span>
              <span>
                {cityName(flight.from)} → {cityName(flight.to)}
              </span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={flight.price} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Status</span>
              <span className="badge">CONFIRMED</span>
            </div>
            <p className="pay-note mt-085">Saved in My bookings on this device. Ticket PDF appears when admin uploads it.</p>
            <div className="btn-row mt-115">
              <Link to="/bookings" className="btn btn-sea">
                My bookings
              </Link>
              <Link to="/flights" className="btn btn-ghost">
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
          <span className="eyebrow">Flights</span>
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
              <span>Flight</span>
              <span>
                {flight.airline} {flight.flightNo}
              </span>
            </div>
            <div className="summary-row">
              <span>Route</span>
              <span>
                {cityName(flight.from)} → {cityName(flight.to)}
              </span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={flight.price} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Status</span>
              <span className="badge badge-amber">PENDING</span>
            </div>
            <p className="pay-note mt-085">
              We do not auto-ticket. This page refreshes when admin confirms your Pi payment.
            </p>
            <Link to="/flights" className="btn btn-sea mt-115">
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
          <span className="eyebrow">Flights · Pay with Pi</span>
          <h1>
            Pay {formatPi(amountPiPay)} for {cityName(flight.from)} → {cityName(flight.to)}
          </h1>
          <p>
            {flight.airline} {flight.flightNo}
            {flight.fareName ? ` · ${flight.fareName}` : ""} · {formatPiUsdRate()} · live display{" "}
            {amountPiDisplay}. Status: PENDING_PI_PAYMENT.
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
              <span>Passenger</span>
              <span>{name.trim()}</span>
            </div>
            <div className="summary-row">
              <span>Flight</span>
              <span>
                {flight.airline} {flight.flightNo}
              </span>
            </div>
            <div className="summary-row">
              <span>Time</span>
              <span>
                {flight.depart} – {flight.arrive} · {flight.duration}
              </span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={flight.price} className="triple-price triple-price--end" />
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
              auto-ticket.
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
        <span className="eyebrow">Passenger details</span>
        <h1>Book your flight</h1>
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
          <h2>Traveler</h2>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="name">Full name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <fieldset className="field full traveler-gender">
              <legend>Gender</legend>
              <div className="traveler-gender-options" role="radiogroup" aria-label="Gender">
                <label>
                  <input
                    type="radio"
                    name="gender"
                    value="male"
                    checked={gender === "male"}
                    onChange={() => setGender("male")}
                  />
                  Male
                </label>
                <label>
                  <input
                    type="radio"
                    name="gender"
                    value="female"
                    checked={gender === "female"}
                    onChange={() => setGender("female")}
                  />
                  Female
                </label>
              </div>
            </fieldset>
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
          </div>
          {error ? <p className="error-text">{error}</p> : null}
          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary btn-pi">
              Continue to Pi payment
            </button>
            <Link to={`/flights/results?${resultsQs.toString()}`} className="btn btn-ghost">
              Change flight
            </Link>
          </div>
        </form>

        <aside className="panel">
          <h2>Trip summary</h2>
          <div className="summary-row">
            <span>Flight</span>
            <span>
              {flight.airline} {flight.flightNo}
            </span>
          </div>
          {flight.fareName ? (
            <div className="summary-row">
              <span>Fare</span>
              <span>{flight.fareName}</span>
            </div>
          ) : null}
          <div className="summary-row">
            <span>Route</span>
            <span>
              {cityName(flight.from)} → {cityName(flight.to)}
            </span>
          </div>
          <div className="summary-row">
            <span>Time</span>
            <span>
              {flight.depart} – {flight.arrive}
            </span>
          </div>
          <div className="summary-row">
            <span>Travelers</span>
            <span>{guests}</span>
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
