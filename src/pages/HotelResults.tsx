import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { type Hotel } from "../data/mock";
import { formatCatalogPi } from "../lib/pi";
import { STAR_CATEGORIES, indiaCityName, nightsBetween } from "../data/indiaHotels";
import { formatPiUsdRate } from "../lib/pi";
import { fetchHotels, rememberHotel, type TravelSource } from "../lib/travelApi";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

function passengerSummary(adults: string, children: string): string {
  const a = Math.max(0, Number(adults) || 0);
  const c = Math.max(0, Number(children) || 0);
  const parts = [`${a} Adult${a === 1 ? "" : "s"}`];
  if (c > 0) parts.push(`${c} Child${c === 1 ? "" : "ren"}`);
  return parts.join(", ");
}

export function HotelResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const city = params.get("city") ?? "BOM";
  const checkin = params.get("checkin") ?? "";
  const checkout = params.get("checkout") ?? "";
  const nightsParam = params.get("nights");
  const nights = checkout && checkin ? String(nightsBetween(checkin, checkout)) : nightsParam ?? "3";
  const adults = params.get("adults") ?? (params.get("passengers") ?? params.get("guests") ?? "2");
  const children = params.get("children") ?? params.get("child") ?? "0";
  const passengers = String(Number(adults) + Number(children) || Number(adults) || 2);
  const nationality = params.get("nationality") ?? "Indian";
  const starsRequired = Number(params.get("stars") || 0);
  const [starFilter, setStarFilter] = useState(starsRequired > 0 ? starsRequired : 0);
  const [selected, setSelected] = useState<string | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [source, setSource] = useState<TravelSource>("sample");
  const [message, setMessage] = useState("Searching hotels…");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (starsRequired > 0) setStarFilter(starsRequired);
  }, [starsRequired]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setSelected(null);
    fetchHotels({ city, checkin, nights, adults, children })
      .then((data) => {
        if (cancelled) return;
        setHotels(data.hotels || []);
        setSource(data.source);
        setMessage(
          data.message ||
            (data.source === "live"
              ? "Live hotel results (Pi Payment Only)"
              : "Sample hotel data · Pi Payment Only"),
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setHotels([]);
        setSource("error");
        const raw = err instanceof Error ? err.message : "";
        const leaked =
          /pay2all|pay\s*2\s*all|tbo|tektravels|amadeus|api\s*token|bearer|wallet/i.test(raw);
        setError(
          leaked || raw.startsWith("{") || raw.startsWith("[")
            ? "Hotel search is temporarily unavailable."
            : raw.slice(0, 180) || "Hotel search failed",
        );
        setMessage("Could not reach hotel search.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [city, checkin, nights, adults, children]);

  const results = useMemo(() => {
    let list = hotels;
    if (starFilter > 0) list = list.filter((h) => h.stars === starFilter);
    return [...list].sort((a, b) => a.pricePerNight - b.pricePerNight);
  }, [hotels, starFilter]);

  function continueBook() {
    if (!selected) return;
    const hotel = hotels.find((h) => h.id === selected);
    if (!hotel) return;
    rememberHotel(hotel);
    const qs = new URLSearchParams({
      id: selected,
      checkin,
      checkout: checkout || "",
      nights,
      adults,
      children,
      passengers,
      guests: passengers,
      stars: String(starFilter || starsRequired || ""),
      nationality,
    });
    navigate(`/hotels/book?${qs.toString()}`);
  }

  const editQs = new URLSearchParams({
    city,
    checkin,
    checkout: checkout || "",
    adults,
    children,
    guests: passengers,
    stars: String(starsRequired || starFilter || ""),
    nationality,
  });

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Select stay</span>
        <h1>Hotels in {indiaCityName(city)}</h1>
        <p>
          {checkin ? `Check-in ${checkin}` : "Flexible"}
          {checkout ? ` · CHECK-OUT ${checkout}` : ` · ${nights} night${nights === "1" ? "" : "s"}`}
          {` · PASSENGER: ${passengerSummary(adults, children)}`}
          {nationality ? ` · ${nationality}` : ""}
          {` · ${formatPiUsdRate()}`}
        </p>
        {source === "error" && message ? (
          <p className="sample-banner mt-065">
            <span className="badge badge-sample">Error</span>
            {message}
          </p>
        ) : message && !loading ? (
          <p className="sample-banner mt-065">
            <span className={`badge ${source === "live" ? "badge-live" : "badge-sample"}`}>
              {source === "live" ? "Live" : "Sample"}
            </span>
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
          <h3>Search Preferences &amp; Nationality</h3>
          <p className="ink-soft text-092">Nationality: {nationality}</p>
          <p className="ink-soft text-092">PASSENGER: {passengerSummary(adults, children)}</p>
          <fieldset className="filter-group">
            <legend>Star Category</legend>
            {STAR_CATEGORIES.map((n) => (
              <label key={n}>
                <input
                  type="radio"
                  name="stars"
                  checked={starFilter === n}
                  onChange={() => setStarFilter(n)}
                />
                {n} Star
              </label>
            ))}
          </fieldset>
          <Link to={`/hotels?${editQs.toString()}`} className="btn-text">
            ← Edit search
          </Link>
        </aside>

        <div>
          {loading ? (
            <div className="empty panel">
              <p>Searching hotels…</p>
            </div>
          ) : error ? (
            <div className="empty panel">
              <p className="error-text">{error}</p>
            </div>
          ) : results.length === 0 ? (
            <div className="empty panel">
              <p>
                No {starFilter ? `${starFilter}-star ` : ""}hotels in {indiaCityName(city)}. Try another India city or
                star category.
              </p>
            </div>
          ) : (
            <div className="result-list">
              {results.map((h) => (
                <article
                  key={h.id}
                  className={`result-card hotel-card${selected === h.id ? " selected" : ""}`}
                >
                  <img src={h.image} alt="" loading="lazy" />
                  <div className="result-main">
                    <h3>{h.name}</h3>
                    <div className="result-meta">
                      <span className="stars">{"★".repeat(Math.max(1, Math.min(5, h.stars)))}</span>
                      <span>{h.area}</span>
                      <span>{h.rating.toFixed(1)} rating</span>
                    </div>
                    <p className="mt-045 ink-soft text-092">{h.description}</p>
                  </div>
                  <div className="result-price">
                    <div className="per">per night</div>
                    <div className="amount">{formatCatalogPi(h.pricePerNight)}</div>
                    <PiGcvPrice inr={h.pricePerNight} />
                    <button
                      type="button"
                      className="btn btn-sea mt-055"
                      onClick={() => setSelected(h.id)}
                    >
                      {selected === h.id ? "Selected" : "Select"}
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
