import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { cities } from "../data/mock";
import { Steps } from "../components/Steps";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";

type TicketOrder = {
  orderId: string;
  hasTicket: boolean;
  title?: string;
  guestName?: string;
  status?: string;
};

export function Flights() {
  const navigate = useNavigate();
  const [from, setFrom] = useState("DEL");
  const [to, setTo] = useState("GOI");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [guests, setGuests] = useState("1");

  const [ticketOrderId, setTicketOrderId] = useState("");
  const [ticketInfo, setTicketInfo] = useState<TicketOrder | null>(null);
  const [ticketError, setTicketError] = useState("");
  const [ticketBusy, setTicketBusy] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    navigate(`/flights/results?from=${from}&to=${to}&date=${date}&guests=${guests}`);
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
    const id = (ticketInfo?.orderId || ticketOrderId).trim();
    if (!id) return;
    setTicketBusy(true);
    setTicketError("");
    try {
      await ensureCsrfToken();
      const res = await fetch(`/api/flight-orders/ticket?orderId=${encodeURIComponent(id)}`, {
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
        <span className="eyebrow">Flights</span>
        <h1>Find your flight</h1>
        <p>Sample IndiGo Delhi → Goa inventory (public demo; rate-limited search API).</p>
        <Steps
          items={[
            { label: "Search", state: "active" },
            { label: "Select", state: "todo" },
            { label: "Book", state: "todo" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell mt-125">
        <form className="search-panel" onSubmit={onSubmit}>
          <div className="search-grid">
            <div className="field">
              <label htmlFor="from">From</label>
              <select id="from" value={from} onChange={(e) => setFrom(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="to">To</label>
              <select id="to" value={to} onChange={(e) => setTo(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="date">Depart</label>
              <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="guests">Travelers</label>
              <select id="guests" value={guests} onChange={(e) => setGuests(e.target.value)}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn btn-primary" type="submit">
              Search flights
            </button>
          </div>
          <p className="sample-banner">
            <span className="badge badge-sample">Sample data</span>
            Sample route: Delhi (DEL) → Goa (GOI) · IndiGo 6E 2145.
          </p>
        </form>

        <div className="panel mt-125" style={{ maxWidth: 520 }}>
          <h2>Download ticket</h2>
          <p className="ink-soft">Enter your Order ID from payment confirmation to look up or download your ticket PDF.</p>
          <form className="form-grid mt-1" onSubmit={onLookupTicket}>
            <div className="field full">
              <label htmlFor="ticket-id">Order ID</label>
              <input
                id="ticket-id"
                value={ticketOrderId}
                onChange={(e) => setTicketOrderId(e.target.value.toUpperCase())}
                placeholder="SH-…"
              />
            </div>
            <button type="submit" className="btn btn-ghost" disabled={ticketBusy}>
              Look up
            </button>
          </form>
          {ticketError ? <p className="error-text">{ticketError}</p> : null}
          {ticketInfo ? (
            <div className="mt-1">
              <div className="summary-row">
                <span>Status</span>
                <span>{ticketInfo.hasTicket ? "Ticket ready" : "Ticket pending"}</span>
              </div>
              {ticketInfo.hasTicket ? (
                <button
                  type="button"
                  className="btn btn-primary mt-085"
                  disabled={ticketBusy}
                  onClick={() => void onDownloadTicket()}
                >
                  Download ticket PDF
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
