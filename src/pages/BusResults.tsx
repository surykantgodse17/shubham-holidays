import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { cityName, formatINR, type Bus } from "../data/mock";
import { formatPiUsdRate } from "../lib/pi";
import { fetchBuses, rememberBus, type TravelSource } from "../lib/travelApi";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

export function BusResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = params.get("from") ?? "BOM";
  const to = params.get("to") ?? "GOI";
  const date = params.get("date") ?? "";
  const passengers = params.get("passengers") ?? "1";
  const [busType, setBusType] = useState("any");
  const [selected, setSelected] = useState<string | null>(null);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [source, setSource] = useState<TravelSource>("sample");
  const [message, setMessage] = useState("Searching buses…");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setSelected(null);
    fetchBuses({ from, to, date, adults: passengers })
      .then((data) => {
        if (cancelled) return;
        setBuses(data.buses || []);
        setSource(data.source);
        setMessage(data.message || "Available coaches for this route");
      })
      .catch((err) => {
        if (cancelled) return;
        setBuses([]);
        setSource("error");
        setError(err instanceof Error ? err.message : "Bus search failed");
        setMessage("Could not reach bus search.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [from, to, date, passengers]);

  const results = useMemo(() => {
    let list = buses;
    if (busType !== "any") {
      list = list.filter((b) => b.busType.toLowerCase().includes(busType));
    }
    return [...list].sort((a, b) => a.price - b.price);
  }, [buses, busType]);

  function continueBook() {
    if (!selected) return;
    const bus = buses.find((b) => b.id === selected);
    if (!bus) return;
    rememberBus(bus);
    navigate(
      `/buses/book?id=${selected}&from=${from}&to=${to}&date=${date}&passengers=${passengers}`,
    );
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Select coach</span>
        <h1>
          {cityName(from)} → {cityName(to)}
        </h1>
        <p>
          {date || "Flexible"} · {passengers} passenger{passengers === "1" ? "" : "s"} ·{" "}
          {formatPiUsdRate()}
        </p>
        <p className="sample-banner mt-065">
          <span className={`badge ${source === "error" ? "badge-sample" : "badge"}`}>
            {source === "error" ? "Unavailable" : "Available"}
          </span>
          {message}
        </p>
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
            <legend>Coach type</legend>
            {[
              ["any", "Any"],
              ["sleeper", "Sleeper"],
              ["seater", "Seater"],
              ["volvo", "Volvo"],
            ].map(([id, label]) => (
              <label key={id}>
                <input
                  type="radio"
                  name="busType"
                  checked={busType === id}
                  onChange={() => setBusType(id)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <Link to="/buses" className="btn-text">
            ← Edit search
          </Link>
        </aside>

        <div>
          {loading ? (
            <div className="empty panel">
              <p>Searching buses…</p>
            </div>
          ) : error ? (
            <div className="empty panel">
              <p className="error-text">{error}</p>
            </div>
          ) : results.length === 0 ? (
            <div className="empty panel">
              <p>No coaches for this route. Try Mumbai → Goa, Bengaluru → Goa, or Delhi → Mumbai.</p>
            </div>
          ) : (
            <div className="result-list">
              {results.map((b) => (
                <article
                  key={b.id}
                  className={`result-card${selected === b.id ? " selected" : ""}`}
                >
                  <div className="result-main">
                    <h3>
                      {b.operator} · {b.busNo}
                    </h3>
                    <div className="result-meta">
                      <span>{b.busType}</span>
                      <span>
                        {b.depart} → {b.arrive}
                      </span>
                      <span>{b.duration}</span>
                      <span>{b.seatsLeft} seats left</span>
                    </div>
                  </div>
                  <div className="result-price">
                    <div className="per">per seat</div>
                    <div className="amount">{formatINR(b.price)}</div>
                    <PiGcvPrice inr={b.price} />
                    <button
                      type="button"
                      className="btn btn-sea mt-055"
                      onClick={() => setSelected(b.id)}
                    >
                      {selected === b.id ? "Selected" : "Select"}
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
