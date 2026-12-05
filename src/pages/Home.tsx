import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Nav } from "../components/Nav";
import { PiGcvPrice } from "../components/PiGcvPrice";
import {
  cities,
  destinations,
  domesticPackages,
  formatINR,
  internationalPackages,
  pilgrimageDestinations,
} from "../data/mock";
import { defaultCheckout, indiaHotelCities, resolveIndiaHotelCity } from "../data/indiaHotels";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/messages";

type Tab = "flights" | "hotels" | "recharge";
type FlightTripType = "oneway" | "roundtrip" | "multistop";

function defaultReturnDate() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

export function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("flights");
  const [flightTrip, setFlightTrip] = useState<FlightTripType>("oneway");
  const [from, setFrom] = useState("DEL");
  const [to, setTo] = useState("GOI");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [returnDate, setReturnDate] = useState(defaultReturnDate);
  const [flightNonstop, setFlightNonstop] = useState(false);
  const [cityInput, setCityInput] = useState("Mumbai");
  const [hotelCheckout, setHotelCheckout] = useState(() =>
    defaultCheckout(new Date().toISOString().slice(0, 10), 3),
  );
  const [hotelStars, setHotelStars] = useState("4");
  const [guests, setGuests] = useState("2");
  const [hotelAdults, setHotelAdults] = useState("2");
  const [hotelChildren, setHotelChildren] = useState("0");

  const flightTripTabs: { id: FlightTripType; label: string }[] = [
    { id: "oneway", label: "One way" },
    { id: "roundtrip", label: "Round trip" },
    { id: "multistop", label: "Multi stop" },
  ];

  const searchTabs: { id: Tab; labelKey: MessageKey }[] = [
    { id: "flights", labelKey: "search.flights" },
    { id: "hotels", labelKey: "search.hotels" },
    { id: "recharge", labelKey: "search.recharge" },
  ];

  useEffect(() => {
    const state = location.state as { scrollTo?: string } | null;
    if (state?.scrollTo !== "packages") return;
    const t = window.setTimeout(() => {
      document.getElementById("home-packages")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(t);
  }, [location.state]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    if (tab === "flights") {
      if (flightTrip === "multistop") {
        navigate("/flights");
        return;
      }
      const qs = new URLSearchParams({
        from,
        to,
        date,
        guests,
        trip: flightTrip,
      });
      if (flightTrip === "roundtrip") {
        qs.set("return", returnDate > date ? returnDate : defaultReturnDate());
      }
      if (flightNonstop) qs.set("nonstop", "1");
      navigate(`/flights/results?${qs.toString()}`);
    } else if (tab === "hotels") {
      const city = resolveIndiaHotelCity(cityInput) ?? indiaHotelCities[0];
      const checkout = hotelCheckout > date ? hotelCheckout : defaultCheckout(date, 3);
      const adults = String(Math.min(6, Math.max(1, Number(hotelAdults) || 1)));
      const children = String(Math.min(4, Math.max(0, Number(hotelChildren) || 0)));
      const passengers = String(Number(adults) + Number(children));
      const qs = new URLSearchParams({
        city: city.code,
        checkin: date,
        checkout,
        adults,
        children,
        passengers,
        guests: passengers,
        stars: hotelStars,
        nationality: "Indian",
      });
      navigate(`/hotels/results?${qs.toString()}`);
    } else {
      navigate("/recharge");
    }
  }

  return (
    <div className="page">
      <section className="hero hero-with-overlay" aria-label="Shubham Holidays hero">
        <div
          className="hero-media hero-media-mainnet02"
          role="img"
          aria-label="Airplane flying over snow-capped mountain peaks above the clouds"
        />
        <div className="hero-overlay hero-overlay-ref">
          <Nav overHero />
          <div className="hero-copy shell">
            <img
              src="/logo-full.png"
              alt=""
              className="hero-copy-logo"
              width={160}
              height={70}
              decoding="async"
            />
            <h1 className="hero-copy-brand">Shubham Holidays</h1>
            <p className="hero-copy-lead">{t("hero.tagline")}</p>
            <p className="hero-copy-desc">{t("hero.desc")}</p>
            <div className="hero-actions">
              <Link to="/flights" className="btn btn-primary">
                {t("hero.searchFlights")}
              </Link>
              <Link to="/hotels" className="btn btn-sea">
                {t("hero.searchHotel")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section shell">
        <form className="search-panel" onSubmit={onSearch}>
          <div className="search-tabs" role="tablist" aria-label={t("search.type")}>
            {searchTabs.map(({ id, labelKey }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>

          {tab === "flights" && (
            <>
              <div className="flight-trip-tabs search-tabs" role="tablist" aria-label="Trip type">
                {flightTripTabs.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={flightTrip === id}
                    onClick={() => setFlightTrip(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {flightTrip === "multistop" ? (
                <div className="search-grid search-grid-compact">
                  <p className="ink-soft text-092 flight-multistop-home-hint">
                    Multi stop needs extra legs — continue on the Flights page to add stops.
                  </p>
                  <button className="btn btn-primary" type="submit">
                    Open Flights
                  </button>
                </div>
              ) : (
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
                  {flightTrip === "roundtrip" ? (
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
                    Search
                  </button>
                </div>
              )}
              <label className="flight-nonstop">
                <input
                  type="checkbox"
                  checked={flightNonstop}
                  onChange={(e) => setFlightNonstop(e.target.checked)}
                />
                Non-stop flights
              </label>
            </>
          )}

          {tab === "hotels" && (
            <div className="search-grid">
              <div className="field">
                <label htmlFor="city">City (India)</label>
                <input
                  id="city"
                  list="home-india-hotel-cities"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="Type or select"
                  autoComplete="off"
                  required
                />
                <datalist id="home-india-hotel-cities">
                  {indiaHotelCities.map((c) => (
                    <option key={c.code} value={c.name} />
                  ))}
                </datalist>
              </div>
              <div className="field">
                <label htmlFor="checkin">Check-in</label>
                <input
                  id="checkin"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDate(next);
                    if (hotelCheckout <= next) setHotelCheckout(defaultCheckout(next, 1));
                  }}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="hcheckout">CHECK-OUT</label>
                <input
                  id="hcheckout"
                  type="date"
                  value={hotelCheckout}
                  min={defaultCheckout(date, 1)}
                  onChange={(e) => setHotelCheckout(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="hstars">Star Category</label>
                <select id="hstars" value={hotelStars} onChange={(e) => setHotelStars(e.target.value)} required>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} Star
                    </option>
                  ))}
                </select>
              </div>
              <fieldset className="field hotel-passenger-fieldset">
                <legend>PASSENGER</legend>
                <div className="hotel-passenger-row">
                  <div className="field">
                    <label htmlFor="hadults">Adults</label>
                    <select id="hadults" value={hotelAdults} onChange={(e) => setHotelAdults(e.target.value)}>
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="hchildren">Child</label>
                    <select id="hchildren" value={hotelChildren} onChange={(e) => setHotelChildren(e.target.value)}>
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
                Find stays
              </button>
            </div>
          )}

          {tab === "recharge" && (
            <div className="search-grid search-grid-compact">
              <div className="field">
                <label htmlFor="q">Prepaid mobile</label>
                <input
                  id="q"
                  readOnly
                  value="Airtel · Vi (Vodafone) · Jio"
                  aria-label="Prepaid operators Airtel, Vi, and Jio"
                />
              </div>
              <button className="btn btn-primary" type="submit">
                Open Mobile Recharge
              </button>
            </div>
          )}

        </form>
      </section>

      <section className="section shell" id="home-packages" aria-labelledby="domestic-packages-heading">
        <div className="section-head">
          <span className="eyebrow">{t("section.domestic.eyebrow")}</span>
          <h2 id="domestic-packages-heading">{t("section.domestic.title")}</h2>
          <p>{t("section.domestic.lead")}</p>
        </div>
        <div className="listing-grid">
          {domesticPackages.map((pkg) => (
            <Link key={pkg.id} to={`/explore/${pkg.id}`} className="listing-card">
              <img src={pkg.image} alt="" loading="lazy" />
              <div className="listing-body">
                <span className="listing-tag">{t("tag.domestic")}</span>
                <h3>{pkg.title}</h3>
                <p className="ink-soft text-092">
                  {pkg.place} · {pkg.duration}
                </p>
                <div className="listing-footer">
                  <div className="listing-price-block">
                    <strong className="listing-price-label">{formatINR(pkg.price)}</strong>
                    <PiGcvPrice inr={pkg.price} />
                  </div>
                  <span className="btn-text">{t("cta.view")}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section shell" aria-labelledby="pilgrimage-heading">
        <div className="section-head">
          <span className="eyebrow">{t("section.pilgrimage.eyebrow")}</span>
          <h2 id="pilgrimage-heading">{t("section.pilgrimage.title")}</h2>
          <p>{t("section.pilgrimage.lead")}</p>
        </div>
        <div className="strip strip-pilgrimage">
          {pilgrimageDestinations.map((d) => (
            <Link key={d.name} to={d.href} className="dest-tile">
              <img src={d.image} alt="" loading="lazy" />
              <div className="dest-tile-body">
                <h3>{d.name}</h3>
                <p>{d.blurb}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section shell">
        <div className="section-head">
          <span className="eyebrow">{t("section.destinations.eyebrow")}</span>
          <h2>{t("section.destinations.title")}</h2>
          <p>{t("section.destinations.lead")}</p>
        </div>
        <div className="strip">
          {destinations.map((d) => (
            <Link key={d.name} to={d.href} className="dest-tile">
              <img src={d.image} alt="" loading="lazy" />
              <div className="dest-tile-body">
                <h3>{d.name}</h3>
                <p>{d.blurb}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section shell" aria-labelledby="international-packages-heading">
        <div className="section-head">
          <span className="eyebrow">{t("section.international.eyebrow")}</span>
          <h2 id="international-packages-heading">{t("section.international.title")}</h2>
          <p>{t("section.international.lead")}</p>
        </div>
        <div className="listing-grid">
          {internationalPackages.map((pkg) => (
            <Link key={pkg.id} to={`/explore/${pkg.id}`} className="listing-card">
              <img src={pkg.image} alt="" loading="lazy" />
              <div className="listing-body">
                <span className="listing-tag listing-tag-intl">{t("tag.international")}</span>
                <h3>{pkg.title}</h3>
                <p className="ink-soft text-092">
                  {pkg.place} · {pkg.duration}
                </p>
                <div className="listing-footer">
                  <div className="listing-price-block">
                    <strong className="listing-price-label">
                      {formatINR(pkg.price)}
                      <span className="price-pp">{t("price.perPerson")}</span>
                    </strong>
                    <PiGcvPrice inr={pkg.price} />
                  </div>
                  <span className="btn-text">{t("cta.viewDetails")}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
