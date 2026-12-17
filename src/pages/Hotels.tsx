import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { formatCatalogPi } from "../lib/pi";
import { fetchHotels } from "../lib/travelApi";
import {
  NATIONALITIES,
  STAR_CATEGORIES,
  applyHotelLiveRateMarkup,
  defaultCheckout,
  indiaHotelCities,
  nightsBetween,
  resolveIndiaHotelCity,
  topHotelsForCity,
} from "../data/indiaHotels";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

export function Hotels() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialCity = resolveIndiaHotelCity(params.get("city") ?? "BOM");
  const [cityInput, setCityInput] = useState(initialCity?.name ?? "Mumbai");
  const [checkin, setCheckin] = useState(() => new Date().toISOString().slice(0, 10));
  const [checkout, setCheckout] = useState(() => defaultCheckout(new Date().toISOString().slice(0, 10), 3));
  const [adults, setAdults] = useState(params.get("adults") ?? "2");
  const [children, setChildren] = useState(params.get("children") ?? params.get("child") ?? "0");
  const [starCategory, setStarCategory] = useState(params.get("stars") ?? "");
  const [nationality, setNationality] = useState(params.get("nationality") ?? "Indian");
  const [cityError, setCityError] = useState("");
  const [starError, setStarError] = useState("");

  const selectedCity = useMemo(() => resolveIndiaHotelCity(cityInput), [cityInput]);
  const [quotedRates, setQuotedRates] = useState<Record<string, number>>({});
  const previewHotels = useMemo(() => {
    if (!selectedCity) return [];
    return topHotelsForCity(selectedCity.code).slice(0, 4);
  }, [selectedCity]);

  useEffect(() => {
    if (!selectedCity) return;
    let cancelled = false;
    const nights = nightsBetween(checkin, checkout);
    fetchHotels({
      city: selectedCity.code,
      checkin,
      nights,
      adults,
      children,
    })
      .then((data) => {
        if (cancelled) return;
        const next: Record<string, number> = {};
        for (const hotel of data.hotels || []) next[hotel.id] = hotel.pricePerNight;
        setQuotedRates(next);
      })
      .catch(() => {
        if (!cancelled) setQuotedRates({});
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCity, checkin, checkout, adults, children]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const city = resolveIndiaHotelCity(cityInput);
    if (!city) {
      setCityError("Choose an India city from the list (or type a matching name).");
      return;
    }
    setCityError("");
    const stars = Number(starCategory);
    if (!STAR_CATEGORIES.includes(stars as (typeof STAR_CATEGORIES)[number])) {
      setStarError("Star Category is required.");
      return;
    }
    setStarError("");
    if (checkout <= checkin) {
      setCheckout(defaultCheckout(checkin, 1));
      return;
    }
    const adultCount = String(Math.min(6, Math.max(1, Number(adults) || 1)));
    const childCount = String(Math.min(4, Math.max(0, Number(children) || 0)));
    const passengers = String(Number(adultCount) + Number(childCount));
    const qs = new URLSearchParams({
      city: city.code,
      checkin,
      checkout,
      adults: adultCount,
      children: childCount,
      passengers,
      guests: passengers,
      stars: String(stars),
      nationality,
    });
    navigate(`/hotels/results?${qs.toString()}`);
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Hotels</span>
        <h1>Find a stay in India</h1>
        <p>Pick an India city, review top hotels, set star category and dates, then continue to booking and Pi payment.</p>
        <Steps
          items={[
            { label: "Search", state: "active" },
            { label: "Select", state: "todo" },
            { label: "Book", state: "todo" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell mt-125 hotel-search-stack">
        <form className="search-panel" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="city">City (India)</label>
            <input
              id="city"
              list="india-hotel-cities"
              value={cityInput}
              onChange={(e) => {
                setCityInput(e.target.value);
                setCityError("");
              }}
              placeholder="Type or select a city"
              autoComplete="off"
              required
            />
            <datalist id="india-hotel-cities">
              {indiaHotelCities.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.code}
                </option>
              ))}
            </datalist>
            {cityError ? <p className="error-text mt-045">{cityError}</p> : null}
            <p className="ink-soft text-092 mt-045">Hotels are available for India cities only.</p>
          </div>

          {selectedCity && previewHotels.length > 0 ? (
            <section className="hotel-top-preview mt-125" aria-label={`Top hotels in ${selectedCity.name}`}>
              <h2 className="hotel-section-title">Top hotels in {selectedCity.name}</h2>
              <p className="ink-soft text-092">Popular stays for this city — refine with star category below.</p>
              <div className="hotel-preview-list">
                {previewHotels.map((h) => {
                  const shown = quotedRates[h.id] ?? applyHotelLiveRateMarkup(h.pricePerNight);
                  return (
                    <article key={h.id} className="hotel-preview-card">
                      <img src={h.image} alt="" loading="lazy" />
                      <div>
                        <h3>{h.name}</h3>
                        <p className="result-meta">
                          <span className="stars">{"★".repeat(h.stars)}</span>
                          <span>{h.area}</span>
                        </p>
                        <p className="hotel-preview-rate">
                          from {formatCatalogPi(shown)}
                          <span className="per"> / night</span>
                        </p>
                        <PiGcvPrice inr={shown} />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section className="hotel-prefs mt-125" aria-labelledby="search-prefs-heading">
            <h2 id="search-prefs-heading" className="hotel-section-title">
              Search Preferences &amp; Nationality
            </h2>
            <div className="search-grid hotel-prefs-grid">
              <div className="field">
                <label htmlFor="nationality">Nationality</label>
                <select id="nationality" value={nationality} onChange={(e) => setNationality(e.target.value)}>
                  {NATIONALITIES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="stars">Star Category</label>
                <select
                  id="stars"
                  value={starCategory}
                  onChange={(e) => {
                    setStarCategory(e.target.value);
                    setStarError("");
                  }}
                  required
                >
                  <option value="" disabled>
                    Select stars
                  </option>
                  {STAR_CATEGORIES.map((n) => (
                    <option key={n} value={n}>
                      {n} Star
                    </option>
                  ))}
                </select>
                {starError ? <p className="error-text mt-045">{starError}</p> : null}
              </div>
              <div className="field">
                <label htmlFor="checkin">Check-in</label>
                <input
                  id="checkin"
                  type="date"
                  value={checkin}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCheckin(next);
                    if (checkout <= next) setCheckout(defaultCheckout(next, 1));
                  }}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="checkout">CHECK-OUT</label>
                <input
                  id="checkout"
                  type="date"
                  value={checkout}
                  min={defaultCheckout(checkin, 1)}
                  onChange={(e) => setCheckout(e.target.value)}
                  required
                />
              </div>
              <fieldset className="field hotel-passenger-fieldset">
                <legend>PASSENGER</legend>
                <div className="hotel-passenger-row">
                  <div className="field">
                    <label htmlFor="adults">Adults</label>
                    <select id="adults" value={adults} onChange={(e) => setAdults(e.target.value)}>
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="children">Child</label>
                    <select id="children" value={children} onChange={(e) => setChildren(e.target.value)}>
                      {[0, 1, 2, 3, 4].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </fieldset>
              <button className="btn btn-primary" type="submit">
                Search hotels
              </button>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}
