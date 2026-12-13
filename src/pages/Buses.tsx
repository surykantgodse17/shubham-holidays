import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { cities } from "../data/mock";
import { Steps } from "../components/Steps";

export function Buses() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [from, setFrom] = useState(params.get("from") ?? "BOM");
  const [to, setTo] = useState(params.get("to") ?? "GOI");
  const [date, setDate] = useState(
    () => params.get("date") ?? new Date().toISOString().slice(0, 10),
  );
  const [passengers, setPassengers] = useState(params.get("passengers") ?? "1");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    navigate(
      `/buses/results?from=${from}&to=${to}&date=${date}&passengers=${passengers}`,
    );
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Bus Booking</span>
        <h1>Find a coach</h1>
        <p>Choose your route and travel date, then pick a coach and continue to booking.</p>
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
              <label htmlFor="bus-from">From</label>
              <select id="bus-from" value={from} onChange={(e) => setFrom(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bus-to">To</label>
              <select id="bus-to" value={to} onChange={(e) => setTo(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bus-date">Travel date</label>
              <input
                id="bus-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="bus-passengers">Passengers</label>
              <select
                id="bus-passengers"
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
            <button className="btn btn-primary" type="submit">
              Search buses
            </button>
          </div>
          <p className="sample-banner">
            Popular routes: Mumbai → Goa, Bengaluru → Goa, Delhi → Mumbai.
          </p>
        </form>
      </div>
    </div>
  );
}
