import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { type Bus, busCityName } from "../data/indiaBuses";
import { formatPiUsdRate } from "../lib/pi";
import { fetchBuses, fetchBusSeatLayout, rememberBus, type TravelSource } from "../lib/travelApi";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import {
  addDays,
  busTags,
  clock12,
  dayLabel,
  matchesTypeFilters,
  sortBuses,
  timeBucketOf,
  type BusSort,
  type TimeBucket,
  type TypeFilter,
} from "../lib/busResults";

type ExpandKey = "amenities" | "points" | "reviews" | "policy";

const TYPE_OPTS: { id: TypeFilter; label: string }[] = [
  { id: "ac", label: "AC" },
  { id: "nonac", label: "Non-AC" },
  { id: "seater", label: "Seater" },
  { id: "sleeper", label: "Sleeper" },
];

const TIME_OPTS: { id: TimeBucket; label: string }[] = [
  { id: "before6", label: "Before 6 AM" },
  { id: "am", label: "6 AM – 12 PM" },
  { id: "pm", label: "12 – 6 PM" },
  { id: "after6", label: "After 6 PM" },
];

export function BusResults() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const from = params.get("from") ?? "DEL";
  const to = params.get("to") ?? "BOM";
  const date = params.get("date") ?? "";
  const passengers = params.get("passengers") ?? params.get("guests") ?? "1";
  const [buses, setBuses] = useState<Bus[]>([]);
  const [source, setSource] = useState<TravelSource>("sample");
  const [message, setMessage] = useState("Searching buses…");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<BusSort>("cheapest");
  const [types, setTypes] = useState<TypeFilter[]>([]);
  const [times, setTimes] = useState<TimeBucket[]>([]);
  const [operators, setOperators] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openPanel, setOpenPanel] = useState<{ id: string; key: ExpandKey } | null>(null);
  const [pointsByTrip, setPointsByTrip] = useState<
    Record<string, { boarding: { name: string; time: string }[]; dropping: { name: string; time: string }[]; error?: string }>
  >({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    fetchBuses({ from, to, date, passengers })
      .then((data) => {
        if (cancelled) return;
        const list = data.buses || [];
        setBuses(list);
        setSource(data.source);
        setMessage(data.message || "Buses · Pi Payment Only");
        const hi = list.reduce((m, b) => Math.max(m, b.price || 0), 0);
        setMaxPrice(hi);
        setTypes([]);
        setTimes([]);
        setOperators([]);
        setSort("cheapest");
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

  const priceBounds = useMemo(() => {
    if (!buses.length) return { min: 0, max: 0 };
    return {
      min: buses.reduce((m, b) => Math.min(m, b.price || 0), buses[0].price),
      max: buses.reduce((m, b) => Math.max(m, b.price || 0), 0),
    };
  }, [buses]);

  const operatorStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of buses) {
      const name = b.operator || "Operator";
      const prev = map.get(name);
      if (prev == null || b.price < prev) map.set(name, b.price);
    }
    return [...map.entries()].sort((a, b) => a[1] - b[1]);
  }, [buses]);

  const filtered = useMemo(() => {
    const cap = maxPrice || priceBounds.max;
    return sortBuses(
      buses.filter((b) => {
        if (cap && b.price > cap) return false;
        if (!matchesTypeFilters(b, types)) return false;
        if (times.length && !times.includes(timeBucketOf(b) as TimeBucket)) return false;
        if (operators.length && !operators.includes(b.operator)) return false;
        return true;
      }),
      sort,
    );
  }, [buses, maxPrice, priceBounds.max, types, times, operators, sort]);

  function toggleType(id: TypeFilter) {
    setTypes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function toggleTime(id: TimeBucket) {
    setTimes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function toggleOperator(name: string) {
    setOperators((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));
  }

  function goBook(bus: Bus) {
    rememberBus(bus);
    const qs = new URLSearchParams({
      id: bus.id,
      from,
      to,
      date,
      passengers,
      guests: passengers,
    });
    navigate(`/buses/book?${qs.toString()}`);
  }

  async function togglePanel(bus: Bus, key: ExpandKey) {
    const same = openPanel?.id === bus.id && openPanel.key === key;
    if (same) {
      setOpenPanel(null);
      return;
    }
    setOpenPanel({ id: bus.id, key });
    if (key !== "points") return;
    const tripId = bus.tripId;
    const hasInline =
      (bus.boardingPoints && bus.boardingPoints.length) ||
      (bus.droppingPoints && bus.droppingPoints.length);
    if (hasInline || !tripId || pointsByTrip[tripId]) return;
    try {
      const layout = await fetchBusSeatLayout(tripId);
      setPointsByTrip((prev) => ({
        ...prev,
        [tripId]: { boarding: layout.boardingPoints, dropping: layout.droppingPoints },
      }));
    } catch {
      setPointsByTrip((prev) => ({
        ...prev,
        [tripId]: { boarding: [], dropping: [], error: "Pickup and drop points are unavailable." },
      }));
    }
  }

  const editQs = new URLSearchParams({ from, to, date, passengers });
  const depLabel = dayLabel(date);
  const n = filtered.length;

  const filterBody = (
    <>
      <h3>Filters</h3>
      <p className="ink-soft text-092">
        {busCityName(from)} → {busCityName(to)}
        {date ? ` · ${date}` : ""}
      </p>
      <Link to={`/buses?${editQs.toString()}`} className="btn-text">
        ← Edit search
      </Link>

      <fieldset className="filter-group mt-1">
        <legend>Bus type</legend>
        {TYPE_OPTS.map((opt) => (
          <label key={opt.id}>
            <input
              type="checkbox"
              checked={types.includes(opt.id)}
              onChange={() => toggleType(opt.id)}
            />
            {opt.label}
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group">
        <legend>Departure time</legend>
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
          <legend>Max price</legend>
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

      {operatorStats.length ? (
        <fieldset className="filter-group">
          <legend>Bus operators</legend>
          {operatorStats.map(([name, min]) => (
            <label key={name} className="bus-op-filter">
              <span>
                <input
                  type="checkbox"
                  checked={operators.includes(name)}
                  onChange={() => toggleOperator(name)}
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
            <p className="bus-results-count">{loading ? "Searching…" : `${n} bus${n === 1 ? "" : "es"}`}</p>
            <div className="bus-sort-tabs" role="tablist" aria-label="Sort buses">
              {(
                [
                  ["cheapest", "Cheapest"],
                  ["fastest", "Fastest"],
                  ["departure", "Departure"],
                  ["seats", "Seats"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={sort === id}
                  className={sort === id ? "bus-sort-tabs--on" : undefined}
                  onClick={() => setSort(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="empty panel">
              <p>Searching buses…</p>
            </div>
          ) : error ? (
            <div className="empty panel">
              <p className="error-text">{error}</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty panel">
              <p>
                No buses match these filters for {busCityName(from)} → {busCityName(to)}.
              </p>
            </div>
          ) : (
            <div className="result-list">
              {filtered.map((b) => {
                const tags = busTags(b);
                const nights = b.overnightDays || 0;
                const arrDate = nights ? addDays(date, nights) : date;
                const arrDay = dayLabel(arrDate);
                const open = openPanel?.id === b.id ? openPanel.key : null;
                const tripPoints = b.tripId ? pointsByTrip[b.tripId] : undefined;
                const boarding = (b.boardingPoints && b.boardingPoints.length
                  ? b.boardingPoints
                  : tripPoints?.boarding) || [];
                const dropping = (b.droppingPoints && b.droppingPoints.length
                  ? b.droppingPoints
                  : tripPoints?.dropping) || [];
                const canPoints = Boolean(
                  (b.boardingPoints && b.boardingPoints.length) ||
                    (b.droppingPoints && b.droppingPoints.length) ||
                    b.tripId,
                );
                return (
                  <article key={b.id} className="result-card bus-result-card">
                    <div className="bus-result-top">
                      <div>
                        <h3>{b.operator}</h3>
                        <p className="bus-result-type">{b.busType}</p>
                        {tags.length ? (
                          <div className="bus-result-tags">
                            {tags.map((t) => (
                              <span key={t.id} className={`bus-tag bus-tag--${t.id}`}>
                                {t.label}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="bus-result-times">
                        <div>
                          <div className="bus-clock">{clock12(b.depart)}</div>
                          {depLabel ? <div className="bus-day">{depLabel}</div> : null}
                        </div>
                        <div className="bus-dur">{b.duration || "—"}</div>
                        <div>
                          <div className="bus-clock">{clock12(b.arrive)}</div>
                          <div className="bus-day">
                            {arrDay}
                            {nights > 0 ? (
                              <span className="bus-plus">+{nights} day{nights === 1 ? "" : "s"}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      <div className="result-price bus-result-price">
                        <TriplePrice inr={b.price} className="triple-price triple-price--end" />
                        {b.seatsLeft > 0 ? (
                          <p className="bus-seats-left">{b.seatsLeft} seats left</p>
                        ) : null}
                        {b.singleSeats ? (
                          <p className="bus-seats-left">{b.singleSeats} single seats</p>
                        ) : null}
                        <button type="button" className="btn btn-sea mt-055" onClick={() => goBook(b)}>
                          Select seats
                        </button>
                      </div>
                    </div>
                    <div className="bus-result-links">
                      {b.amenities?.length ? (
                        <button type="button" onClick={() => void togglePanel(b, "amenities")}>
                          Amenities
                        </button>
                      ) : null}
                      {canPoints ? (
                        <button type="button" onClick={() => void togglePanel(b, "points")}>
                          Pickup & drop points
                        </button>
                      ) : null}
                      <button type="button" onClick={() => void togglePanel(b, "reviews")}>
                        Ratings & reviews
                      </button>
                      {b.policy ? (
                        <button type="button" onClick={() => void togglePanel(b, "policy")}>
                          Policies
                        </button>
                      ) : null}
                    </div>
                    {open === "amenities" && b.amenities?.length ? (
                      <p className="bus-result-panel">{b.amenities.join(" · ")}</p>
                    ) : null}
                    {open === "points" ? (
                      <div className="bus-result-panel">
                        {tripPoints?.error ? <p>{tripPoints.error}</p> : null}
                        {!tripPoints?.error && !boarding.length && !dropping.length && b.tripId && !tripPoints ? (
                          <p>Loading points…</p>
                        ) : null}
                        {boarding.length ? (
                          <p>
                            <strong>Pickup:</strong>{" "}
                            {boarding.map((p) => `${p.name}${p.time && p.time !== "--:--" ? ` (${p.time})` : ""}`).join(" · ")}
                          </p>
                        ) : null}
                        {dropping.length ? (
                          <p>
                            <strong>Drop:</strong>{" "}
                            {dropping.map((p) => `${p.name}${p.time && p.time !== "--:--" ? ` (${p.time})` : ""}`).join(" · ")}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    {open === "reviews" ? (
                      <div className="bus-result-panel">
                        {b.live && Number.isFinite(b.rating) && (b.rating || 0) > 0 ? (
                          <p>
                            {b.rating!.toFixed(1)}
                            {b.reviewCount ? ` · ${b.reviewCount} review${b.reviewCount === 1 ? "" : "s"}` : ""}
                          </p>
                        ) : null}
                        {b.reviews?.length
                          ? b.reviews.map((r, i) => <p key={i}>{r.text}</p>)
                          : b.live && Number.isFinite(b.rating) && (b.rating || 0) > 0
                            ? null
                            : (
                              <p>No reviews yet</p>
                            )}
                      </div>
                    ) : null}
                    {open === "policy" && b.policy ? (
                      <p className="bus-result-panel">{b.policy}</p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {filtersOpen ? (
        <div className="bus-filter-sheet" role="dialog" aria-label="Filters">
          <button type="button" className="bus-filter-backdrop" onClick={() => setFiltersOpen(false)} />
          <div className="filters bus-filter-sheet-panel">
            {filterBody}
            <button type="button" className="btn btn-primary mt-1" onClick={() => setFiltersOpen(false)}>
              Show {n} bus{n === 1 ? "" : "es"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
