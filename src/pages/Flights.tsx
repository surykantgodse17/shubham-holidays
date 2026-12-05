import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { cities, cityName, formatINR } from "../data/mock";
import { useI18n } from "../i18n/I18nProvider";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import {
  authenticatePi,
  connectPiForCheckout,
  fareToPi,
  flightFareProductId,
  formatPi,
  formatPiPlain,
  formatPiUsdRate,
  initialPiConnectionState,
  inrToUsd,
  isPiSandbox,
  payWithPi,
  payWithSandboxDemo,
  PI_USD_RATE_COPY,
  type PiConnectionState,
} from "../lib/pi";
import { addBooking, makeBookingId } from "../lib/storage";

type FareCurrency = "INR" | "USD";

const PREF_TIMES = [
  "Any / Anytime",
  "Morning (05:00–11:00)",
  "Afternoon (11:00–17:00)",
  "Evening (17:00–22:00)",
  "Night (22:00–05:00)",
];

function googleFlightsUrl(from: string, to: string, date: string) {
  const q = `Flights from ${from} to ${to} on ${date}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&curr=INR`;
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
      return "Preparing Pi…";
    case "connecting":
      return state.detail;
    case "ready":
      return isPiSandbox()
        ? "Pi Browser ready (Testnet sandbox)."
        : "Pi Browser ready (Mainnet).";
    case "sandbox-fallback":
      return state.reason;
    case "error":
      return state.message;
  }
}

type TicketOrder = {
  orderId: string;
  hasTicket: boolean;
  title?: string;
  guestName?: string;
  status?: string;
};

export function Flights() {
  const { t } = useI18n();

  // Part 1 — Google Flights
  const [gfFrom, setGfFrom] = useState("DEL");
  const [gfTo, setGfTo] = useState("BOM");
  const [gfDate, setGfDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Part 2 — booking form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [fromCity, setFromCity] = useState("DEL");
  const [toCity, setToCity] = useState("BOM");
  const [travelDate, setTravelDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [prefTime, setPrefTime] = useState(PREF_TIMES[0]);
  const [prefAirline, setPrefAirline] = useState("");
  const [passengers, setPassengers] = useState("1");
  const [altAgree, setAltAgree] = useState(false);
  const [currency, setCurrency] = useState<FareCurrency>("INR");
  const [amountInput, setAmountInput] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [piUser, setPiUser] = useState("");
  const [conn, setConn] = useState<PiConnectionState>(() => initialPiConnectionState());
  const [paidOrderId, setPaidOrderId] = useState("");
  const [paidPi, setPaidPi] = useState(0);

  // Ticket download
  const [ticketOrderId, setTicketOrderId] = useState("");
  const [ticketInfo, setTicketInfo] = useState<TicketOrder | null>(null);
  const [ticketError, setTicketError] = useState("");
  const [ticketBusy, setTicketBusy] = useState(false);

  useEffect(() => {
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

  const amountNum = useMemo(() => {
    const raw = amountInput.trim();
    if (!raw) return null;
    if (currency === "INR") {
      if (!/^[1-9]\d*$/.test(raw)) return null;
      return Number(raw);
    }
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [amountInput, currency]);

  const productId = useMemo(
    () => (amountNum != null ? flightFareProductId(currency, amountNum) : null),
    [amountNum, currency],
  );

  const amountUsd = useMemo(() => {
    if (amountNum == null) return 0;
    return currency === "USD" ? amountNum : inrToUsd(amountNum);
  }, [amountNum, currency]);

  const amountPi = useMemo(() => {
    if (amountNum == null) return 0;
    return fareToPi(currency, amountNum);
  }, [amountNum, currency]);

  const amountInrDisplay = useMemo(() => {
    if (amountNum == null) return 0;
    return currency === "INR" ? amountNum : Math.round(amountNum * 83);
  }, [amountNum, currency]);

  const canPayWithPi = conn.status === "ready" && conn.hasBridge;
  const canSandboxDemo = conn.status === "sandbox-fallback" || conn.status === "error";
  const isConnecting = conn.status === "connecting";

  function openGoogleFlights() {
    if (gfFrom === gfTo) {
      setError("From and To must be different for Google Flights.");
      return;
    }
    setError("");
    window.open(googleFlightsUrl(gfFrom, gfTo, gfDate), "_blank", "noopener,noreferrer");
  }

  async function finishLocal(
    bookingId: string,
    paymentMethod: string,
    amountPiPaid: number,
    opts: { status: "confirmed" | "demo"; paymentId?: string; txid?: string },
  ) {
    addBooking({
      kind: "flight",
      id: productId || "fb",
      title: `Flight · ${cityName(fromCity)} → ${cityName(toCity)}`,
      subtitle: `${travelDate} · ${passengers} pax · ${prefAirline || "Any airline"} · ${prefTime}`,
      amount: amountInrDisplay,
      bookingId,
      createdAt: new Date().toISOString(),
      guestName: name.trim(),
      email: email.trim(),
      paymentMethod,
      status: opts.status,
      meta: {
        passengers,
        phone: phone.trim(),
        fromCity,
        toCity,
        travelDate,
        prefTime,
        prefAirline: prefAirline.trim() || "Any",
        altAgree: altAgree ? "yes" : "no",
        currency,
        amountEntered: String(amountNum ?? ""),
        amountPi: String(amountPiPaid),
        piPaymentId: opts.paymentId || "",
        piTxid: opts.txid || "",
      },
    });
    setPaidOrderId(bookingId);
    setPaidPi(amountPiPaid);
    setTicketOrderId(bookingId);
  }

  async function onPay(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim() || !phone.trim()) {
      setError("Full name, email, and phone are required.");
      return;
    }
    if (fromCity === toCity) {
      setError("From City and To City must be different.");
      return;
    }
    if (!altAgree) {
      setError(t("flights.altAgree"));
      return;
    }
    if (amountNum == null || !productId) {
      setError(
        currency === "INR"
          ? "Enter a whole-rupee amount from ₹500 to ₹500,000."
          : "Enter a USD amount from $5.00 to $10,000.00.",
      );
      return;
    }

    setProcessing(true);
    const bookingId = makeBookingId();
    const subtitle = `${cityName(fromCity)} → ${cityName(toCity)} · ${travelDate} · ${passengers} pax`;
    const title = `Flight booking · ${cityName(fromCity)} → ${cityName(toCity)}`;
    const memo = `Shubham Holidays · Flight ${fromCity}-${toCity}`.slice(0, 120);
    const meta = {
      passengers,
      phone: phone.trim(),
      fromCity,
      toCity,
      travelDate,
      prefTime,
      prefAirline: prefAirline.trim() || "Any",
      altAgree: "yes",
      currency,
      amountEntered: String(amountNum),
    };

    try {
      if (!canPayWithPi) {
        if (!canSandboxDemo) {
          setError("Pi is not ready yet. Wait for Ready, or open this app in Pi Browser.");
          return;
        }
        const result = await payWithSandboxDemo({
          amountInr: currency === "INR" ? amountNum : undefined,
          amountUsd: currency === "USD" ? amountNum : amountUsd,
          bookingId,
        });
        await finishLocal(bookingId, "Local demo — not a Pi payment", result.amountPi, {
          status: "demo",
          paymentId: result.paymentId,
        });
        return;
      }

      const result = await payWithPi({
        kind: "flight",
        productId,
        guests: Number(passengers) || 1,
        memo,
        bookingId,
        guestName: name.trim(),
        email: email.trim(),
        title,
        subtitle,
        amountInr: amountInrDisplay,
        meta,
      });
      await finishLocal(bookingId, "Pi (Mainnet)", result.amountPi, {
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

  async function onLookupTicket(e: FormEvent) {
    e.preventDefault();
    setTicketError("");
    setTicketInfo(null);
    const id = ticketOrderId.trim();
    if (!id) {
      setTicketError("Enter your Order ID.");
      return;
    }
    setTicketBusy(true);
    try {
      await ensureCsrfToken();
      const res = await fetch("/api/flight-orders/lookup", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...browserSessionHeaders(),
        },
        body: JSON.stringify({ orderId: id }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; order?: TicketOrder };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Order not found.");
      }
      setTicketInfo(data.order);
    } catch (err) {
      setTicketError(err instanceof Error ? err.message : "Lookup failed.");
    } finally {
      setTicketBusy(false);
    }
  }

  async function onDownloadTicket() {
    setTicketError("");
    const id = (ticketInfo?.orderId || ticketOrderId).trim();
    if (!id) return;
    setTicketBusy(true);
    try {
      await ensureCsrfToken();
      const res = await fetch(
        `/api/flight-orders/ticket?orderId=${encodeURIComponent(id)}`,
        {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/pdf",
            ...browserSessionHeaders(),
          },
        },
      );
      if (!res.ok) {
        let msg = t("flights.ticketPending");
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
      a.download = `ticket-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setTicketError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setTicketBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">{t("flights.eyebrow")}</span>
        <h1>{t("flights.title")}</h1>
        <p>{t("flights.lead")}</p>
      </div>

      <div className="shell mt-125">
        <section className="panel flights-direct">
          <h2>{t("flights.directTitle")}</h2>
          <div className="search-grid search-grid-trip mt-1">
            <div className="field">
              <label htmlFor="gf-from">{t("flights.from")}</label>
              <select id="gf-from" value={gfFrom} onChange={(e) => setGfFrom(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code}) · {c.country}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="gf-to">{t("flights.to")}</label>
              <select id="gf-to" value={gfTo} onChange={(e) => setGfTo(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code}) · {c.country}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="gf-date">{t("flights.date")}</label>
              <input
                id="gf-date"
                type="date"
                value={gfDate}
                onChange={(e) => setGfDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="flights-cta-row">
            <button type="button" className="btn btn-sea flights-cta-btn" onClick={openGoogleFlights}>
              {t("flights.googleCta")}
            </button>
            <a href="#book" className="btn btn-primary flights-cta-btn flights-cta-btn-pay">
              {t("flights.payCta")}
            </a>
          </div>
          <p className="recharge-hint">{t("flights.directLead")}</p>
        </section>
      </div>

      <div className="shell book-layout mt-125" id="book">
        {paidOrderId ? (
          <div className="panel flights-success">
            <h2>{t("flights.orderId")}</h2>
            <p className="flights-order-id">{paidOrderId}</p>
            <p className="flights-success-msg">{t("flights.paySuccess")}</p>
            {paidPi > 0 ? (
              <p className="ink-soft">
                {formatPi(paidPi)} · {PI_USD_RATE_COPY}
              </p>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost mt-1"
              onClick={() => {
                setPaidOrderId("");
                setPaidPi(0);
              }}
            >
              Book another flight
            </button>
          </div>
        ) : (
          <form className="panel" onSubmit={onPay}>
            <h2>{t("flights.bookTitle")}</h2>
            <p className="ink-soft">{t("flights.bookLead")}</p>

            <div className="form-grid mt-125">
              <div className="field full">
                <label htmlFor="fname">{t("flights.fullName")}</label>
                <input
                  id="fname"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="femail">{t("flights.email")}</label>
                <input
                  id="femail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="fphone">{t("flights.phone")}</label>
                <input
                  id="fphone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="ffrom">{t("flights.fromCity")}</label>
                <select id="ffrom" value={fromCity} onChange={(e) => setFromCity(e.target.value)}>
                  {cities.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="fto">{t("flights.toCity")}</label>
                <select id="fto" value={toCity} onChange={(e) => setToCity(e.target.value)}>
                  {cities.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="fdate">{t("flights.travelDate")}</label>
                <input
                  id="fdate"
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="ftime">{t("flights.prefTime")}</label>
                <select id="ftime" value={prefTime} onChange={(e) => setPrefTime(e.target.value)}>
                  {PREF_TIMES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="fairline">{t("flights.prefAirline")}</label>
                <input
                  id="fairline"
                  value={prefAirline}
                  onChange={(e) => setPrefAirline(e.target.value)}
                  placeholder="IndiGo, Air India,…"
                />
              </div>
              <div className="field">
                <label htmlFor="fpax">{t("flights.passengers")}</label>
                <select
                  id="fpax"
                  value={passengers}
                  onChange={(e) => setPassengers(e.target.value)}
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="fcur">{t("flights.currency")}</label>
                <select
                  id="fcur"
                  value={currency}
                  onChange={(e) => {
                    setCurrency(e.target.value as FareCurrency);
                    setAmountInput("");
                  }}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="famt">{t("flights.amount")}</label>
                <input
                  id="famt"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) =>
                    setAmountInput(
                      currency === "INR"
                        ? e.target.value.replace(/\D/g, "").slice(0, 6)
                        : e.target.value.replace(/[^\d.]/g, "").slice(0, 10),
                    )
                  }
                  placeholder={currency === "INR" ? "e.g. 12500" : "e.g. 150.00"}
                  required
                />
              </div>
            </div>

            <label className="recharge-confirm flights-alt-agree">
              <input
                type="checkbox"
                checked={altAgree}
                onChange={(e) => setAltAgree(e.target.checked)}
                required
              />
              <span>{t("flights.altAgree")}</span>
            </label>

            <div className={`pi-status pi-status-${conn.status} mt-125`} role="status" aria-live="polite">
              <div className="pi-status-row">
                <span className={`badge ${conn.status === "error" ? "badge-amber" : "badge"}`}>
                  {statusLabel(conn)}
                </span>
                {conn.status === "ready" && (
                  <span className="badge badge-sample">
                    {isPiSandbox() ? "Testnet · Test Pi" : "Mainnet · Pi"}
                  </span>
                )}
              </div>
              <p>{statusDetail(conn)}</p>
              {conn.status === "ready" && (
                <button
                  type="button"
                  className="btn btn-text"
                  disabled={processing}
                  onClick={async () => {
                    setError("");
                    try {
                      const session = await authenticatePi([
                        "username",
                        "payments",
                        "wallet_address",
                      ]);
                      setPiUser(session.username || "Pi user");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Pi sign-in failed.");
                    }
                  }}
                >
                  {piUser ? `Signed in as @${piUser}` : "Sign in with Pi"}
                </button>
              )}
            </div>

            {error ? <p className="error-text">{error}</p> : null}

            <button
              type="submit"
              className="btn btn-primary btn-pi btn-block mt-115"
              disabled={processing || isConnecting || (!canPayWithPi && !canSandboxDemo) || !altAgree}
            >
              {processing
                ? "Waiting for Pi…"
                : isConnecting
                  ? "Checking Pi Browser…"
                  : t("flights.payCta")}
            </button>
            {canSandboxDemo ? (
              <p className="demo-pay-warning mt-085">
                Outside Pi Browser this saves a local demo only — not a real Pi payment. Open in Pi
                Browser for Mainnet.
              </p>
            ) : null}
          </form>
        )}

        <aside className="panel">
          <h2>Summary</h2>
          <div className="summary-row">
            <span>Route</span>
            <span>
              {cityName(fromCity)} → {cityName(toCity)}
            </span>
          </div>
          <div className="summary-row">
            <span>{t("flights.travelDate")}</span>
            <span>{travelDate}</span>
          </div>
          <div className="summary-row">
            <span>{t("flights.passengers")}</span>
            <span>{passengers}</span>
          </div>
          <div className="summary-row">
            <span>{t("flights.amount")}</span>
            <span>
              {amountNum == null
                ? "—"
                : currency === "INR"
                  ? formatINR(amountNum)
                  : `$${amountNum.toFixed(2)}`}
            </span>
          </div>
          <div className="summary-row">
            <span>≈ USD</span>
            <span>{amountNum == null ? "—" : `$${amountUsd.toFixed(2)}`}</span>
          </div>
          <div className="summary-row">
            <span>Pi</span>
            <span>{amountNum == null ? "—" : `${formatPiPlain(amountPi)} π`}</span>
          </div>
          <p className="pay-note mt-085">
            {formatPiUsdRate()} · Pi amount = USD ÷ 314159
          </p>

          <hr className="flights-divider" />

          <h2>{t("flights.ticketTitle")}</h2>
          <p className="ink-soft">{t("flights.ticketLead")}</p>
          <form className="form-grid mt-1" onSubmit={onLookupTicket}>
            <div className="field full">
              <label htmlFor="ticket-id">{t("flights.orderId")}</label>
              <input
                id="ticket-id"
                value={ticketOrderId}
                onChange={(e) => setTicketOrderId(e.target.value.toUpperCase())}
                placeholder="SH-…"
              />
            </div>
            <button type="submit" className="btn btn-ghost" disabled={ticketBusy}>
              {t("flights.ticketLookup")}
            </button>
          </form>
          {ticketError ? <p className="error-text">{ticketError}</p> : null}
          {ticketInfo ? (
            <div className="mt-1">
              <div className="summary-row">
                <span>Status</span>
                <span>{ticketInfo.hasTicket ? "Ticket ready" : t("flights.ticketPending")}</span>
              </div>
              {ticketInfo.hasTicket ? (
                <button
                  type="button"
                  className="btn btn-sea btn-block mt-085"
                  disabled={ticketBusy}
                  onClick={onDownloadTicket}
                >
                  {t("flights.ticketDownload")}
                </button>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
