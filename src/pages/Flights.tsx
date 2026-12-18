import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { findAirportByCode } from "../data/airports";
import { formatPiUsdRate } from "../lib/pi";
import { AirportTypeahead } from "../components/AirportTypeahead";
import { Steps } from "../components/Steps";

const CABIN_OPTIONS = [
  { value: "Economy", label: "Economy" },
  { value: "PremiumEconomy", label: "Premium Economy" },
  { value: "Business", label: "Business" },
  { value: "First", label: "First" },
] as const;

export function Flights() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [from, setFrom] = useState(() => {
    const code = (params.get("from") || "DEL").toUpperCase();
    return findAirportByCode(code)?.code ?? "DEL";
  });
  const [to, setTo] = useState(() => {
    const code = (params.get("to") || "BOM").toUpperCase();
    return findAirportByCode(code)?.code ?? "BOM";
  });
  const [departDate, setDepartDate] = useState(
    () => params.get("date") || new Date().toISOString().slice(0, 10),
  );
  const [returnDate, setReturnDate] = useState(
    () => params.get("return") || params.get("returnDate") || "",
  );
  const [adults, setAdults] = useState(() => params.get("adults") || params.get("guests") || "1");
  const [children, setChildren] = useState(() => params.get("children") || "0");
  const [infants, setInfants] = useState(() => params.get("infants") || "0");
  const [cabinClass, setCabinClass] = useState(
    () => params.get("cabin") || params.get("cabinClass") || "Economy",
  );
  const [error, setError] = useState("");

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!findAirportByCode(from) || !findAirportByCode(to)) {
      setError("Choose From and To airports from the suggestions.");
      return;
    }
    if (from === to) {
      setError("From and To must be different airports.");
      return;
    }
    if (!departDate) {
      setError("Select a departure date.");
      return;
    }
    const qs = new URLSearchParams({
      from,
      to,
      date: departDate,
      adults,
      children,
      infants,
      cabin: cabinClass,
      guests: adults,
    });
    if (returnDate) qs.set("return", returnDate);
    navigate(`/flights/results?${qs.toString()}`);
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Flights</span>
        <h1>Search flights</h1>
        <p>
          Search fares in INR and Pi — same live GCV rate as Recharge ({formatPiUsdRate()}).
        </p>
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
        <form className="search-panel" onSubmit={onSearch}>
          <div className="search-grid">
            <div className="field">
              <label htmlFor="fl-from">From</label>
              <AirportTypeahead id="fl-from" value={from} onChange={setFrom} required />
            </div>
            <div className="field">
              <label htmlFor="fl-to">To</label>
              <AirportTypeahead id="fl-to" value={to} onChange={setTo} required />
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
            <button className="btn btn-primary" type="submit">
              Search flights
            </button>
          </div>
          {error ? <p className="error-text mt-085">{error}</p> : null}
          <p className="ink-soft text-092 mt-085">
            Popular routes include Delhi–Mumbai, Mumbai–Delhi, Bengaluru–Delhi, and Hyderabad–Mumbai.
          </p>
        </form>
      </div>
    </div>
  );
}
