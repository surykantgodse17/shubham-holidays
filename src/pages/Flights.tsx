import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { cities, cityName, type Flight } from "../data/mock";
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
import { addBooking, makeBookingId } from "../lib/storage";
import { fetchFlights, rememberFlight, type FlightSearchResponse } from "../lib/travelApi";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { useUsdInrRate } from "../hooks/useUsdInrRate";
import { formatDisplayPi } from "../lib/displayPrice";
import { useSearchParams } from "react-router-dom";

type Step = "search" | "results" | "PENDING_PI_PAYMENT" | "pending";

const CABIN_OPTIONS = [
  { value: "Economy", label: "Economy" },
  { value: "PremiumEconomy", label: "Premium Economy" },
  { value: "Business", label: "Business" },
  { value: "First", label: "First" },
] as const;

const INDIA_CITIES = cities.filter((c) => c.country === "India");

function stopsLabel(stops: number) {
  if (stops <= 0) return "Non-stop";
  if (stops === 1) return "1 stop";
  return `${stops} stops`;
}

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

export function Flights() {
  const [params] = useSearchParams();
  const usdInr = useUsdInrRate();
  const [step, setStep] = useState<Step>("search");
  const [from, setFrom] = useState(() => (params.get("from") || "DEL").toUpperCase());
  const [to, setTo] = useState(() => (params.get("to") || "BOM").toUpperCase());
  const [departDate, setDepartDate] = useState(
    () => params.get("date") || new Date().toISOString().slice(0, 10),
  );
  const [returnDate, setReturnDate] = useState("");
  const [adults, setAdults] = useState("1");
  const [children, setChildren] = useState("0");
  const [infants, setInfants] = useState("0");
  const [cabinClass, setCabinClass] = useState("Economy");
  const [guestName, setGuestName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [walletHint, setWalletHint] = useState("");

  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<FlightSearchResponse | null>(null);
  const [selected, setSelected] = useState<Flight | null>(null);
  const [bookingId, setBookingId] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [conn, setConn] = useState<PiConnectionState>(() => initialPiConnectionState());

  const amountInr = selected?.price ?? 0;
  const amountPiPay = amountInr > 0 ? inrToPi(amountInr) : 0;
  const amountPiDisplay = amountInr > 0 ? formatDisplayPi(amountInr, usdInr) : "—";

  const canPayWithPi = conn.status === "ready" && conn.hasBridge;
  const canSandboxDemo = conn.status === "sandbox-fallback" || conn.status === "error";
  const isConnecting = conn.status === "connecting";

  const sampleBanner = useMemo(() => {
    if (!result) return "";
    if (result.source === "sample" || result.subscriptionRequired) {
      return result.message || "Sample fares — Pay2All test/UAT flight search unavailable.";
    }
    return result.message || "";
  }, [result]);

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

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (from === to) {
      setError("From and To must be different cities.");
      return;
    }
    if (!departDate) {
      setError("Select a departure date.");
      return;
    }
    setSearching(true);
    setSelected(null);
    try {
      const data = await fetchFlights({
        from,
        to,
        date: departDate,
        returnDate: returnDate || undefined,
        adults,
        children,
        infants,
        cabinClass,
        provider: "pay2all",
      });
      setResult(data);
      setStep("results");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }

  function onBookWithPi(flight: Flight) {
    setError("");
    if (!guestName.trim() || !email.trim()) {
      setError("Enter passenger name and email before booking.");
      return;
    }
    rememberFlight(flight);
    setSelected(flight);
    setStep("PENDING_PI_PAYMENT");
  }

  async function persistPending(bid: string, paymentId: string, txid: string) {
    if (!selected) return;
    const subtitle = `${cityName(selected.from)} → ${cityName(selected.to)} · ${departDate}${
      returnDate ? ` · return ${returnDate}` : ""
    } · ${selected.airline} ${selected.flightNo}`;
    await submitPendingFlight({
      bookingId: bid,
      productId: selected.id,
      title: `${selected.airline} ${selected.flightNo}`,
      subtitle,
      guestName: guestName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      amountInr: selected.price,
      amountPi: inrToPi(selected.price),
      guests: Number(adults) || 1,
      paymentMethod: "Pi",
      status: "pending",
      airline: selected.airline,
      flightNo: selected.flightNo,
      from: selected.from,
      to: selected.to,
      departDate,
      returnDate,
      cabinClass,
      resultIndex: selected.resultIndex || "",
      traceId: selected.traceId || "",
      sample: Boolean(selected.sample || result?.source === "sample"),
      piPaymentId: paymentId,
      piTxid: txid,
      details: subtitle,
    });
    addBooking({
      kind: "flight",
      id: selected.id,
      title: `${selected.airline} ${selected.flightNo}`,
      subtitle: `${subtitle} · PENDING`,
      amount: selected.price,
      bookingId: bid,
      createdAt: new Date().toISOString(),
      guestName: guestName.trim(),
      email: email.trim(),
      paymentMethod: "Pi",
      status: "pending",
      meta: {
        from: selected.from,
        to: selected.to,
        departDate,
      },
    });
    setBookingId(bid);
    setStep("pending");
  }

  async function onIHavePaid(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError("");
    setProcessing(true);
    const bid = makeBookingId();
    try {
      let paymentId = "";
      let txid = "";
      // Keep booking PENDING for admin Pi verify — do not auto-call Pay2All book/ticket
      // and do not auto-confirm via payments/complete (unlike catalog checkout).
      if (canPayWithPi) {
        try {
          const session = await authenticatePi(["username", "payments", "wallet_address"]);
          setWalletHint(session.username ? `@${session.username}` : "Pi wallet connected");
          paymentId = `pi-auth-${bid}`;
        } catch {
          /* still allow pending declare */
        }
      } else {
        const payment = await payWithSandboxDemo({ amountInr: selected.price, bookingId: bid });
        paymentId = payment.paymentId || "";
        txid = payment.txid || "";
      }
      await persistPending(bid, paymentId, txid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save pending booking.");
    } finally {
      setProcessing(false);
    }
  }

  if (step === "pending" && selected) {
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
                {selected.airline} {selected.flightNo}
              </span>
            </div>
            <div className="summary-row">
              <span>Route</span>
              <span>
                {cityName(selected.from)} → {cityName(selected.to)}
              </span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={selected.price} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Status</span>
              <span className="badge badge-amber">PENDING</span>
            </div>
            <p className="pay-note mt-085">
              We do not auto-ticket via Pay2All. After admin confirms your Pi payment in the Admin
              hub Flights tab, your booking will be confirmed.
            </p>
            <button type="button" className="btn btn-sea mt-115" onClick={() => window.location.reload()}>
              Search again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "PENDING_PI_PAYMENT" && selected) {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">Flights · Pay with Pi</span>
          <h1>
            Pay {formatPi(amountPiPay)} for {cityName(selected.from)} → {cityName(selected.to)}
          </h1>
          <p>
            {selected.airline} {selected.flightNo} · {formatPiUsdRate()} · live display {amountPiDisplay}.
            Status: PENDING_PI_PAYMENT.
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
              <span>Flight</span>
              <span>
                {selected.airline} {selected.flightNo}
              </span>
            </div>
            <div className="summary-row">
              <span>Time</span>
              <span>
                {selected.depart} – {selected.arrive} · {selected.duration}
              </span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={selected.price} className="triple-price triple-price--end" />
            </div>
            <button type="button" className="btn btn-text mt-085" onClick={() => setStep("results")}>
              ← Back to results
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
              Send Pi, then tap I Have Paid. Status stays PENDING until admin confirms. We never call
              Pay2All book/ticket automatically.
            </p>
            {isPiSandbox() ? (
              <p className="pay-note mt-055">Testnet / sandbox mode.</p>
            ) : null}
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
        <span className="eyebrow">Flights</span>
        <h1>Search flights</h1>
        <p>
          Pay2All fare search — Test mode (UAT sandbox) by default
          {result?.mode ? ` · ${result.mode}` : ""}. Prices in INR and Pi — same live GCV rate as
          Recharge ({formatPiUsdRate()}).
        </p>
      </div>

      <div className="shell">
        <form className="panel" onSubmit={onSearch}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="fl-from">From</label>
              <select id="fl-from" value={from} onChange={(e) => setFrom(e.target.value)} required>
                {INDIA_CITIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fl-to">To</label>
              <select id="fl-to" value={to} onChange={(e) => setTo(e.target.value)} required>
                {INDIA_CITIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fl-depart">Depart date</label>
              <input
                id="fl-depart"
                type="date"
                value={departDate}
                onChange={(e) => setDepartDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="fl-return">Return date (optional)</label>
              <input
                id="fl-return"
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                min={departDate}
              />
            </div>
            <div className="field">
              <label htmlFor="fl-adults">Adults</label>
              <select id="fl-adults" value={adults} onChange={(e) => setAdults(e.target.value)}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fl-children">Children</label>
              <select id="fl-children" value={children} onChange={(e) => setChildren(e.target.value)}>
                {[0, 1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fl-infants">Infants</label>
              <select id="fl-infants" value={infants} onChange={(e) => setInfants(e.target.value)}>
                {[0, 1, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fl-cabin">Cabin class</label>
              <select
                id="fl-cabin"
                value={cabinClass}
                onChange={(e) => setCabinClass(e.target.value)}
              >
                {CABIN_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="fl-name">Passenger name</label>
              <input
                id="fl-name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Full name"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="fl-email">Email</label>
              <input
                id="fl-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="fl-phone">Phone</label>
              <input
                id="fl-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          {error ? <p className="error-text">{error}</p> : null}
          <button type="submit" className="btn btn-primary mt-115" disabled={searching}>
            {searching ? "Searching…" : "Search flights"}
          </button>
        </form>

        {step === "results" && result ? (
          <div className="mt-125">
            {sampleBanner ? (
              <p className="pay-note">
                <span className="badge badge-sample">Sample</span> {sampleBanner}
              </p>
            ) : null}
            {result.source === "test" || (result.source === "live" && result.mode === "UAT") ? (
              <p className="pay-note">
                <span className="badge badge-amber">Test mode</span>{" "}
                {result.message || "Pay2All UAT sandbox fares (no wallet debit)."}
              </p>
            ) : null}
            {result.source === "live" && result.mode !== "UAT" ? (
              <p className="pay-note">
                <span className="badge">Live</span> {result.message || "Pay2All live fares."}
              </p>
            ) : null}

            <div className="listing-grid mt-1">
              {(result.flights || []).map((f) => (
                <article key={f.id} className="panel">
                  <div className="summary-row">
                    <span>
                      <strong>{f.airline}</strong> · {f.flightNo}
                    </span>
                    {f.sample || result.source === "sample" ? (
                      <span className="badge badge-sample">Sample</span>
                    ) : (
                      <span className="badge">{f.cabin}</span>
                    )}
                  </div>
                  <div className="summary-row">
                    <span>
                      {f.depart} → {f.arrive}
                    </span>
                    <span>{f.duration || "—"}</span>
                  </div>
                  <div className="summary-row">
                    <span>
                      {cityName(f.from)} → {cityName(f.to)}
                    </span>
                    <span>{stopsLabel(f.stops)}</span>
                  </div>
                  <div className="summary-row summary-row-stack">
                    <span>Fare</span>
                    <TriplePrice inr={f.price} className="triple-price triple-price--end" />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-pi btn-block mt-085"
                    onClick={() => onBookWithPi(f)}
                  >
                    Book with Pi
                  </button>
                </article>
              ))}
            </div>
            {!result.flights?.length ? (
              <p className="pay-note mt-085">No flights found for this route.</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
