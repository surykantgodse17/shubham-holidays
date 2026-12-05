import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { cityName, formatINR, type Flight } from "../data/mock";
import { formatPiUsdRate } from "../lib/pi";
import { fetchFlights, rememberFlight, type TravelSource } from "../lib/travelApi";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

function tripLabel(trip: string) {
  if (trip === "roundtrip") return "Round trip";
  if (trip === "multistop") return "Multi stop";
  return "One way";
}

export function FlightResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = params.get("from") ?? "DEL";
  const to = params.get("to") ?? "GOI";
  const date = params.get("date") ?? "";
  const returnDate = params.get("return") ?? "";
  const trip = params.get("trip") ?? "oneway";
  const guests = params.get("guests") ?? "1";
  const legsParam = params.get("legs") ?? "";
  const [nonstop, setNonstop] = useState(() => params.get("nonstop") === "1");
  const [selected, setSelected] = useState<string | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [source, setSource] = useState<TravelSource>("sample");
  const [message, setMessage] = useState("Searching flights…");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setNonstop(params.get("nonstop") === "1");
  }, [params]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setSelected(null);
    fetchFlights({ from, to, date, adults: guests })
      .then((data) => {
        if (cancelled) return;
        setFlights(data.flights || []);
        setSource(data.source);
        setMessage(data.message || (data.source === "live" ? "Live flight results" : "Sample flight data"));
      })
      .catch((err) => {
        if (cancelled) return;
        setFlights([]);
        setSource("error");
        setError(err instanceof Error ? err.message : "Flight search failed");
        setMessage("Could not reach flight search.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [from, to, date, guests]);

  const results = useMemo(() => {
    let list = flights;
    if (nonstop) list = list.filter((f) => f.stops === 0);
    return [...list].sort((a, b) => a.price - b.price);
  }, [flights, nonstop]);

  const routeSummary =
    trip === "multistop" && legsParam
      ? legsParam
          .split(",")
          .map((leg) => {
            const [a, b] = leg.split(":");
            return a && b ? `${cityName(a)} → ${cityName(b)}` : null;
          })
          .filter(Boolean)
          .join(" · ")
      : `${cityName(from)} → ${cityName(to)}`;

  function continueBook() {
    if (!selected) return;
    const flight = flights.find((f) => f.id === selected);
    if (!flight) return;
    rememberFlight(flight);
    const qs = new URLSearchParams({ id: selected, date, guests, trip });
    if (returnDate) qs.set("return", returnDate);
    if (nonstop) qs.set("nonstop", "1");
    navigate(`/flights/book?${qs.toString()}`);
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Select flight</span>
        <h1>{routeSummary}</h1>
        <p>
          {tripLabel(trip)}
          {date ? ` · Departing ${date}` : " · Flexible date"}
          {trip === "roundtrip" && returnDate ? ` · Return ${returnDate}` : ""}
          {` · ${guests} traveler${guests === "1" ? "" : "s"}`}
          {nonstop ? " · Non-stop" : ""}
          {` · ${formatPiUsdRate()}`}
        </p>
        {source === "error" && message ? (
          <p className="sample-banner mt-065">
            <span className="badge badge-sample">Error</span>
            {message}
          </p>
        ) : null}
        <Steps
          items={[
            { label: "Search", state: "done" },
            { label: "Select", state: "active" },
            { label: "Book", state: "todo" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell results-layout">
        <aside className="filters">
          <h3>Filters</h3>
          <fieldset className="filter-group">
            <legend>Stops</legend>
            <label>
              <input type="checkbox" checked={nonstop} onChange={(e) => setNonstop(e.target.checked)} />
              Non-stop flights
            </label>
          </fieldset>
          <Link to="/flights" className="btn-text">
            ← Edit search
          </Link>
        </aside>

        <div>
          {loading ? (
            <div className="empty panel">
              <p>Searching flights…</p>
            </div>
          ) : error ? (
            <div className="empty panel">
              <p className="error-text">{error}</p>
            </div>
          ) : results.length === 0 ? (
            <div className="empty panel">
              <p>
                No flights for this search.
                {source === "sample"
                  ? " Try Delhi (DEL) → Goa (GOI) for the sample IndiGo flight."
                  : " Try another date or city pair."}
              </p>
            </div>
          ) : (
            <div className="result-list">
              {results.map((f) => (
                <article
                  key={f.id}
                  className={`result-card${selected === f.id ? " selected" : ""}`}
                >
                  <div className="result-main">
                    <h3>
                      {f.airline}{" "}
                      <span className="result-flight-no">
                        {f.flightNo}
                      </span>
                    </h3>
                    <div className="result-meta">
                      <span>
                        {f.depart} → {f.arrive}
                      </span>
                      <span>{f.duration}</span>
                      <span>{f.stops === 0 ? "Non-stop" : `${f.stops} stop${f.stops === 1 ? "" : "s"}`}</span>
                      <span>{f.cabin}</span>
                    </div>
                  </div>
                  <div className="result-price">
                    <div className="per">per traveler</div>
                    <div className="amount">{formatINR(f.price)}</div>
                    <PiGcvPrice inr={f.price} />
                    <button
                      type="button"
                      className="btn btn-sea mt-055"
                      onClick={() => setSelected(f.id)}
                    >
                      {selected === f.id ? "Selected" : "Select"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="btn-row btn-row-end mt-125">
            <button className="btn btn-primary" disabled={!selected} onClick={continueBook}>
              Continue to book
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
