import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { cities, cityName, type Flight } from "../data/mock";
import { formatPiUsdRate } from "../lib/pi";
import { fetchFlights, type FlightSearchResponse } from "../lib/travelApi";
import { TriplePrice } from "../components/TriplePrice";
import { useSearchParams } from "react-router-dom";

type Step = "search" | "results";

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

export function Flights() {
  const [params] = useSearchParams();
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

  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<FlightSearchResponse | null>(null);
  const [error, setError] = useState("");

  const sampleBanner = useMemo(() => {
    if (!result) return "";
    if (result.source === "sample" || result.subscriptionRequired) {
      return result.message || "Sample fares — labelled until Pay2All FLIGHTS subscription is active.";
    }
    return result.message || "";
  }, [result]);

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

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Flights</span>
        <h1>Search flights</h1>
        <p>
          Pay2All fare search (mode {result?.mode || "UAT"}). Prices in INR and Pi — same live GCV
          rate as Recharge ({formatPiUsdRate()}).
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
            {result.source === "live" ? (
              <p className="pay-note">
                <span className="badge">Live</span> {result.message || "Pay2All live fares."}
              </p>
            ) : null}

            <div className="listing-grid mt-1">
              {(result.flights || []).map((f: Flight) => (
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
