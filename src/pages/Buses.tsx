import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { indiaBusCities, resolveBusCity } from "../data/indiaBuses";
import { Steps } from "../components/Steps";

export function Buses() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialFrom = resolveBusCity(params.get("from") ?? "DEL");
  const initialTo = resolveBusCity(params.get("to") ?? "BOM");
  const [fromInput, setFromInput] = useState(initialFrom?.name ?? "New Delhi");
  const [toInput, setToInput] = useState(initialTo?.name ?? "Mumbai");
  const [date, setDate] = useState(
    () => params.get("date") || new Date().toISOString().slice(0, 10),
  );
  const [passengers, setPassengers] = useState(params.get("passengers") ?? "1");
  const [routeError, setRouteError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const from = resolveBusCity(fromInput);
    const to = resolveBusCity(toInput);
    if (!from || !to) {
      setRouteError("Choose From and To cities from the list.");
      return;
    }
    if (from.code === to.code) {
      setRouteError("From and To must be different cities.");
      return;
    }
    setRouteError("");
    const pax = String(Math.min(6, Math.max(1, Number(passengers) || 1)));
    const qs = new URLSearchParams({
      from: from.code,
      to: to.code,
      date,
      passengers: pax,
      guests: pax,
    });
    navigate(`/buses/results?${qs.toString()}`);
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Bus Booking</span>
        <h1>Find a bus in India</h1>
        <p>Choose From, To, travel date and passengers, then continue to booking and Pi payment.</p>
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
              <input
                id="bus-from"
                list="india-bus-cities-from"
                value={fromInput}
                onChange={(e) => {
                  setFromInput(e.target.value);
                  setRouteError("");
                }}
                placeholder="Type or select city"
                autoComplete="off"
                required
              />
              <datalist id="india-bus-cities-from">
                {indiaBusCities.map((c) => (
                  <option key={c.code} value={c.name}>
                    {c.code}
                  </option>
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="bus-to">To</label>
              <input
                id="bus-to"
                list="india-bus-cities-to"
                value={toInput}
                onChange={(e) => {
                  setToInput(e.target.value);
                  setRouteError("");
                }}
                placeholder="Type or select city"
                autoComplete="off"
                required
              />
              <datalist id="india-bus-cities-to">
                {indiaBusCities.map((c) => (
                  <option key={c.code} value={c.name}>
                    {c.code}
                  </option>
                ))}
              </datalist>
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
          {routeError ? <p className="error-text mt-085">{routeError}</p> : null}
          <p className="ink-soft text-092 mt-085">
            Popular routes include Delhi–Mumbai, Mumbai–Pune, Delhi–Jaipur, Bengaluru–Chennai, and
            Hyderabad–Bengaluru.
          </p>
        </form>
      </div>
    </div>
  );
}
