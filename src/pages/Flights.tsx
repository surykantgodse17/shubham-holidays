import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { cities } from "../data/mock";
import { Steps } from "../components/Steps";

export type FlightTripType = "oneway" | "roundtrip" | "multistop";

type Leg = { from: string; to: string; date: string };

function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

function defaultLeg(from = "DEL", to = "GOI"): Leg {
  return { from, to, date: new Date().toISOString().slice(0, 10) };
}

export function Flights() {
  const navigate = useNavigate();
  const [tripType, setTripType] = useState<FlightTripType>("oneway");
  const [from, setFrom] = useState("DEL");
  const [to, setTo] = useState("GOI");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [returnDate, setReturnDate] = useState(tomorrowISO);
  const [guests, setGuests] = useState("1");
  const [nonstop, setNonstop] = useState(false);
  const [legs, setLegs] = useState<Leg[]>([
    defaultLeg("DEL", "BOM"),
    defaultLeg("BOM", "GOI"),
  ]);

  const tripTabs: { id: FlightTripType; label: string }[] = [
    { id: "oneway", label: "One way" },
    { id: "roundtrip", label: "Round trip" },
    { id: "multistop", label: "Multi stop" },
  ];

  function updateLeg(index: number, patch: Partial<Leg>) {
    setLegs((prev) => prev.map((leg, i) => (i === index ? { ...leg, ...patch } : leg)));
  }

  function addLeg() {
    setLegs((prev) => {
      if (prev.length >= 4) return prev;
      const last = prev[prev.length - 1];
      return [...prev, defaultLeg(last?.to ?? "GOI", "DEL")];
    });
  }

  function removeLeg(index: number) {
    setLegs((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== index)));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const qs = new URLSearchParams({
      trip: tripType,
      guests,
    });
    if (nonstop) qs.set("nonstop", "1");

    if (tripType === "multistop") {
      const first = legs[0] ?? defaultLeg();
      qs.set("from", first.from);
      qs.set("to", first.to);
      qs.set("date", first.date);
      qs.set(
        "legs",
        legs.map((leg) => `${leg.from}:${leg.to}:${leg.date}`).join(","),
      );
    } else {
      qs.set("from", from);
      qs.set("to", to);
      qs.set("date", date);
      if (tripType === "roundtrip") {
        const ret = returnDate > date ? returnDate : tomorrowISO();
        qs.set("return", ret);
      }
    }

    navigate(`/flights/results?${qs.toString()}`);
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Flights</span>
        <h1>Find your flight</h1>
        <p>Search routes, pick a flight, then continue to booking and Pi payment.</p>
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
          <div className="search-tabs" role="tablist" aria-label="Trip type">
            {tripTabs.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tripType === id}
                onClick={() => setTripType(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {tripType !== "multistop" ? (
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
              {tripType === "roundtrip" ? (
                <div className="field">
                  <label htmlFor="return">Return</label>
                  <input
                    id="return"
                    type="date"
                    value={returnDate}
                    min={date}
                    onChange={(e) => setReturnDate(e.target.value)}
                    required
                  />
                </div>
              ) : null}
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
          ) : (
            <div className="flight-multistop">
              {legs.map((leg, index) => (
                <div key={`leg-${index}`} className="search-grid flight-leg-grid">
                  <div className="field">
                    <label htmlFor={`leg-from-${index}`}>From · stop {index + 1}</label>
                    <select
                      id={`leg-from-${index}`}
                      value={leg.from}
                      onChange={(e) => updateLeg(index, { from: e.target.value })}
                    >
                      {cities.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`leg-to-${index}`}>To · stop {index + 1}</label>
                    <select
                      id={`leg-to-${index}`}
                      value={leg.to}
                      onChange={(e) => updateLeg(index, { to: e.target.value })}
                    >
                      {cities.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`leg-date-${index}`}>Depart · stop {index + 1}</label>
                    <input
                      id={`leg-date-${index}`}
                      type="date"
                      value={leg.date}
                      onChange={(e) => updateLeg(index, { date: e.target.value })}
                      required
                    />
                  </div>
                  {legs.length > 2 ? (
                    <button
                      type="button"
                      className="btn-text flight-leg-remove"
                      onClick={() => removeLeg(index)}
                    >
                      Remove stop
                    </button>
                  ) : (
                    <span className="flight-leg-spacer" aria-hidden="true" />
                  )}
                </div>
              ))}
              <div className="search-grid flight-multistop-actions">
                <div className="field">
                  <label htmlFor="guests-multi">Travelers</label>
                  <select
                    id="guests-multi"
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={addLeg}
                  disabled={legs.length >= 4}
                >
                  Add stop
                </button>
                <button className="btn btn-primary" type="submit">
                  Search flights
                </button>
              </div>
            </div>
          )}

          <label className="flight-nonstop">
            <input
              type="checkbox"
              checked={nonstop}
              onChange={(e) => setNonstop(e.target.checked)}
            />
            Non-stop flights
          </label>
        </form>
      </div>
    </div>
  );
}
