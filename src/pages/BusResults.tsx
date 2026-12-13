import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { type Bus, busCityName } from "../data/indiaBuses";
import { formatPiUsdRate } from "../lib/pi";
import { fetchBuses, rememberBus, type TravelSource } from "../lib/travelApi";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { isRealBusPhoto } from "../lib/busPhoto";

export function BusResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = params.get("from") ?? "DEL";
  const to = params.get("to") ?? "BOM";
  const date = params.get("date") ?? "";
  const passengers = params.get("passengers") ?? params.get("guests") ?? "1";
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
    fetchBuses({ from, to, date, passengers })
      .then((data) => {
        if (cancelled) return;
        setBuses(data.buses || []);
        setSource(data.source);
        setMessage(data.message || "Buses · Pi Payment Only");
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

  const results = useMemo(
    () => [...buses].sort((a, b) => a.price - b.price),
    [buses],
  );

  function continueBook() {
    if (!selected) return;
    const bus = buses.find((b) => b.id === selected);
    if (!bus) return;
    rememberBus(bus);
    const qs = new URLSearchParams({
      id: selected,
      from,
      to,
      date,
      passengers,
      guests: passengers,
    });
    navigate(`/buses/book?${qs.toString()}`);
  }

  const editQs = new URLSearchParams({ from, to, date, passengers });

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Select bus</span>
        <h1>
          {busCityName(from)} → {busCityName(to)}
        </h1>
        <p>
          {date ? `Travel date ${date}` : "Flexible date"}
          {` · ${passengers} passenger${passengers === "1" ? "" : "s"}`}
          {` · ${formatPiUsdRate()}`}
        </p>
        {source === "error" && message ? (
          <p className="sample-banner mt-065">
            <span className="badge badge-sample">Unavailable</span>
            {message}
          </p>
        ) : message && !loading ? (
          <p className="ink-soft text-092 mt-065">{message}</p>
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
          <h3>Trip</h3>
          <p className="ink-soft text-092">
            {busCityName(from)} → {busCityName(to)}
          </p>
          <p className="ink-soft text-092">Date: {date || "—"}</p>
          <p className="ink-soft text-092">
            Passengers: {passengers}
          </p>
          <Link to={`/buses?${editQs.toString()}`} className="btn-text">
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
              <p>
                No buses found for {busCityName(from)} → {busCityName(to)}. Try another route or
                date.
              </p>
            </div>
          ) : (
            <div className="result-list">
              {results.map((b) => (
                <article
                  key={b.id}
                  className={`result-card hotel-card${isRealBusPhoto(b.image) ? "" : " bus-card--no-photo"}${selected === b.id ? " selected" : ""}`}
                >
                  {isRealBusPhoto(b.image) ? (
                    <img src={b.image} alt="" loading="lazy" />
                  ) : null}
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
                      <span>{b.rating.toFixed(1)} rating</span>
                    </div>
                    <p className="mt-045 ink-soft text-092">{b.amenities.join(" · ")}</p>
                  </div>
                  <div className="result-price">
                    <div className="per">per passenger</div>
                    <TriplePrice
                      inr={b.price}
                      className="triple-price triple-price--end"
                    />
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
