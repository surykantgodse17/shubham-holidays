import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { cityName, type Flight, type FlightFareOption } from "../data/mock";
import { formatPiUsdRate } from "../lib/pi";
import { fetchFlights, rememberFlight, type TravelSource } from "../lib/travelApi";
import { CatalogTriplePrice } from "../components/CatalogTriplePrice";
import { Steps } from "../components/Steps";
import {
  airlineInitials,
  dayLabel,
  sortFlights,
  stopsLabel,
  timeBucketOf,
  type FlightSort,
  type TimeBucket,
} from "../lib/flightResults";

const TIME_OPTS: { id: TimeBucket; label: string }[] = [
  { id: "before6", label: "Before 6 AM" },
  { id: "am", label: "6 AM – 12 PM" },
  { id: "pm", label: "12 – 6 PM" },
  { id: "after6", label: "After 6 PM" },
];

const SORT_OPTS: { id: FlightSort; label: string }[] = [
  { id: "cheapest", label: "Cheapest" },
  { id: "fastest", label: "Fastest" },
  { id: "departure", label: "Departure" },
];

function fareCount(flight: Flight) {
  return Math.max(1, flight.fareOptions?.length || 1);
}

export function FlightResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = (params.get("from") || "DEL").toUpperCase();
  const to = (params.get("to") || "BOM").toUpperCase();
  const date = params.get("date") || "";
  const returnDate = params.get("return") || params.get("returnDate") || "";
  const adults = params.get("adults") || params.get("guests") || "1";
  const children = params.get("children") || "0";
  const infants = params.get("infants") || "0";
  const cabinClass = params.get("cabin") || params.get("cabinClass") || "Economy";

  const [flights, setFlights] = useState<Flight[]>([]);
  const [source, setSource] = useState<TravelSource>("sample");
  const [message, setMessage] = useState("Searching flights…");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<FlightSort>("cheapest");
  const [stops, setStops] = useState<number[]>([]);
  const [times, setTimes] = useState<TimeBucket[]>([]);
  const [airlines, setAirlines] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openFares, setOpenFares] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setOpenFares(null);
    fetchFlights({
      from,
      to,
      date,
      adults,
      children,
      infants,
      returnDate: returnDate || undefined,
      cabinClass,
    })
      .then((data) => {
        if (cancelled) return;
        const list = data.flights || [];
        setFlights(list);
        setSource(data.source);
        setMessage(data.message || "Flights · Pi Payment Only");
        const hi = list.reduce((m, f) => Math.max(m, f.price || 0), 0);
        setMaxPrice(hi);
        setStops([]);
        setTimes([]);
        setAirlines([]);
        setSort("cheapest");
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
  }, [from, to, date, adults, children, infants, returnDate, cabinClass]);

  const priceBounds = useMemo(() => {
    if (!flights.length) return { min: 0, max: 0 };
    return {
      min: flights.reduce((m, f) => Math.min(m, f.price || 0), flights[0]!.price),
      max: flights.reduce((m, f) => Math.max(m, f.price || 0), 0),
    };
  }, [flights]);

  const airlineStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of flights) {
      const name = f.airline || "Airline";
      const prev = map.get(name);
      if (prev == null || f.price < prev) map.set(name, f.price);
    }
    return [...map.entries()].sort((a, b) => a[1] - b[1]);
  }, [flights]);

  const filtered = useMemo(() => {
    const cap = maxPrice || priceBounds.max;
    return sortFlights(
      flights.filter((f) => {
        if (cap && f.price > cap) return false;
        if (stops.length) {
          const bucket = f.stops <= 0 ? 0 : f.stops === 1 ? 1 : 2;
          if (!stops.includes(bucket)) return false;
        }
        if (times.length && !times.includes(timeBucketOf(f))) return false;
        if (airlines.length && !airlines.includes(f.airline)) return false;
        return true;
      }),
      sort,
    );
  }, [flights, maxPrice, priceBounds.max, stops, times, airlines, sort]);

  function toggleStop(n: number) {
    setStops((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));
  }
  function toggleTime(id: TimeBucket) {
    setTimes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function toggleAirline(name: string) {
    setAirlines((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));
  }

  function continueWithFare(flight: Flight, fare?: FlightFareOption) {
    const chosen = fare
      ? {
          ...flight,
          id: fare.id || flight.id,
          price: fare.price,
          resultIndex: fare.resultIndex || flight.resultIndex,
          fareName: fare.fareName,
          baggage: fare.baggage || flight.baggage,
          cabin: (fare.cabin as Flight["cabin"]) || flight.cabin,
        }
      : flight;
    rememberFlight(chosen);
    const qs = new URLSearchParams({
      id: chosen.id,
      from,
      to,
      date,
      guests: adults,
      adults,
      children,
      infants,
      cabin: cabinClass,
    });
    if (returnDate) qs.set("return", returnDate);
    navigate(`/flights/book?${qs.toString()}`);
  }

  const editQs = new URLSearchParams({
    from,
    to,
    date,
    adults,
    children,
    infants,
    cabin: cabinClass,
  });
  if (returnDate) editQs.set("return", returnDate);
  const travellers =
    Number(adults || 1) + Number(children || 0) + Number(infants || 0) || 1;
  const n = filtered.length;
  const sortHint =
    sort === "fastest" ? "Sorted by shortest duration" : sort === "departure" ? "Sorted by departure time" : "Sorted by lowest price";

  const filterBody = (
    <>
      <h3>Filters</h3>
      <fieldset className="filter-group mt-1">
        <legend>STOPS</legend>
        {[
          { id: 0, label: "Non-stop" },
          { id: 1, label: "1 stop" },
          { id: 2, label: "2+ stops" },
        ].map((opt) => (
          <label key={opt.id}>
            <input
              type="checkbox"
              checked={stops.includes(opt.id)}
              onChange={() => toggleStop(opt.id)}
            />
            {opt.label}
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group">
        <legend>DEPARTURE TIME</legend>
        <div className="bus-time-chips">
          {TIME_OPTS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`bus-chip${times.includes(opt.id) ? " bus-chip--on" : ""}`}
              onClick={() => toggleTime(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </fieldset>

      {priceBounds.max > 0 ? (
        <fieldset className="filter-group">
          <legend>MAX PRICE</legend>
          <input
            type="range"
            min={priceBounds.min}
            max={priceBounds.max}
            value={maxPrice || priceBounds.max}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
          />
          <div className="bus-price-range">
            <span>₹{priceBounds.min.toLocaleString("en-IN")}</span>
            <span>Up to ₹{(maxPrice || priceBounds.max).toLocaleString("en-IN")}</span>
          </div>
        </fieldset>
      ) : null}

      {airlineStats.length ? (
        <fieldset className="filter-group">
          <legend>AIRLINES</legend>
          {airlineStats.map(([name, min]) => (
            <label key={name} className="bus-op-filter">
              <span>
                <input
                  type="checkbox"
                  checked={airlines.includes(name)}
                  onChange={() => toggleAirline(name)}
                />
                {name}
              </span>
              <span className="bus-op-min">₹{min.toLocaleString("en-IN")}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
    </>
  );

  return (
    <div className="page">
      <div className="shell page-hero flight-results-hero">
        <div className="flight-results-head">
          <div>
            <h1>
              {cityName(from)} → {cityName(to)}
            </h1>
            <p>
              {date ? dayLabel(date) : "Flexible date"}
              {` · ${travellers} traveller${travellers === 1 ? "" : "s"}`}
              {` · ${cabinClass}`}
              {` · ${formatPiUsdRate()}`}
            </p>
          </div>
          <Link to={`/flights?${editQs.toString()}`} className="btn btn-sea">
            Modify search
          </Link>
        </div>
        {source === "error" && message ? (
          <p className="sample-banner mt-065">
            <span className="badge badge-sample">Unavailable</span>
            {message}
          </p>
        ) : source === "sample" && !loading ? (
          <p className="sample-banner mt-065">
            <span className="badge badge-sample">Sample</span>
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
        <aside className="filters bus-filters-desktop">{filterBody}</aside>

        <div>
          <div className="bus-results-toolbar">
            <button
              type="button"
              className="btn btn-ghost bus-filters-open"
              onClick={() => setFiltersOpen(true)}
            >
              Filters
            </button>
            <div>
              <p className="bus-results-count">
                {loading ? "Searching…" : `${n} flight${n === 1 ? "" : "s"}`}
              </p>
              {!loading ? <p className="ink-soft text-092">{sortHint}</p> : null}
            </div>
            <div className="bus-sort-tabs" role="tablist" aria-label="Sort flights">
              {SORT_OPTS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={sort === opt.id}
                  className={sort === opt.id ? "bus-sort-tabs--on" : undefined}
                  onClick={() => setSort(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {error ? <p className="error-text">{error}</p> : null}

          <div className="result-list">
            {filtered.map((flight) => {
              const open = openFares === flight.id;
              const options = flight.fareOptions?.length
                ? flight.fareOptions
                : [
                    {
                      id: flight.id,
                      fareName: flight.fareName || "Fare",
                      price: flight.price,
                      resultIndex: flight.resultIndex || flight.id,
                    },
                  ];
              return (
                <article key={flight.id} className="result-card flight-result-card">
                  <div className="flight-result-top">
                    <div className="flight-result-airline">
                      <span className="flight-airline-logo" aria-hidden>
                        {airlineInitials(flight)}
                      </span>
                      <div>
                        <strong>{flight.airline}</strong>
                        <p className="ink-soft text-092">{flight.flightNo}</p>
                      </div>
                    </div>
                    <div className="flight-result-times">
                      <div>
                        <strong className="flight-clock">{flight.depart}</strong>
                        <p>{flight.from}</p>
                      </div>
                      <div className="flight-result-duration">
                        <span>{flight.duration}</span>
                        <span className="flight-result-line" />
                        <span className={flight.stops === 0 ? "flight-nonstop" : "ink-soft"}>
                          {stopsLabel(flight.stops)}
                        </span>
                      </div>
                      <div>
                        <strong className="flight-clock">{flight.arrive}</strong>
                        <p>{flight.to}</p>
                      </div>
                    </div>
                    <div className="flight-result-price">
                      <span className="ink-soft text-092">from</span>
                      <CatalogTriplePrice inr={flight.price} className="triple-price triple-price--end" />
                      <p className="flight-fare-count">
                        {fareCount(flight)} fare option{fareCount(flight) === 1 ? "" : "s"}
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setOpenFares(open ? null : flight.id)}
                      >
                        {open ? "Hide fares" : "View fares"}
                      </button>
                    </div>
                  </div>
                  {open ? (
                    <div className="flight-fare-panel">
                      {options.map((fare) => (
                        <div key={fare.id} className="flight-fare-row">
                          <div>
                            <strong>{fare.fareName}</strong>
                            <p className="ink-soft text-092">
                              {fare.refundable ? "Refundable" : "Non-refundable"}
                              {fare.seatsLeft != null ? ` · ${fare.seatsLeft} seats left` : ""}
                            </p>
                          </div>
                          <CatalogTriplePrice inr={fare.price} className="triple-price triple-price--end" />
                          <button
                            type="button"
                            className="btn btn-sea"
                            onClick={() => continueWithFare(flight, fare)}
                          >
                            Continue
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
          {!loading && !filtered.length ? (
            <p className="pay-note">No flights match these filters. Clear a filter and try again.</p>
          ) : null}
        </div>
      </div>

      {filtersOpen ? (
        <div className="bus-filter-sheet" role="dialog" aria-label="Filters">
          <button
            type="button"
            className="bus-filter-backdrop"
            onClick={() => setFiltersOpen(false)}
          />
          <div className="filters bus-filter-sheet-panel">
            {filterBody}
            <button
              type="button"
              className="btn btn-primary mt-1"
              onClick={() => setFiltersOpen(false)}
            >
              Show {n} flight{n === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
