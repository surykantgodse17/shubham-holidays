import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Nav } from "../components/Nav";
import { PiGcvPrice } from "../components/PiGcvPrice";
import {
  cities,
  domesticPackages,
  formatINR,
  internationalPackages,
} from "../data/mock";
import { isPiSandbox } from "../lib/pi";

type Tab = "flights" | "hotels" | "recharge";

export function Home() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("flights");
  const [from, setFrom] = useState("DEL");
  const [to, setTo] = useState("GOI");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [city, setCity] = useState("GOI");
  const [guests, setGuests] = useState("2");
  const showTestPi = isPiSandbox();

  function onSearch(e: FormEvent) {
    e.preventDefault();
    if (tab === "flights") {
      navigate(`/flights/results?from=${from}&to=${to}&date=${date}&guests=${guests}`);
    } else if (tab === "hotels") {
      navigate(`/hotels/results?city=${city}&checkin=${date}&guests=${guests}`);
    } else {
      navigate("/recharge");
    }
  }

  return (
    <div className="page">
      <section className="hero" aria-label="Shubham Holidays hero">
        <div className="hero-media" role="img" aria-label="Beach resort hotel with airplane flying over the ocean" />
      </section>

      <Nav belowHero />

      {showTestPi ? (
        <section className="section shell" aria-labelledby="test-pi-a2u-heading">
          <div className="a2u-banner">
            <div>
              <span className="eyebrow">Staging · Test Pi</span>
              <h2 id="test-pi-a2u-heading">Test Pi App-to-User (A2U)</h2>
              <p>
                Complete 5 unique wallet A2U payouts here to unlock Mainnet wallet Apply. Open in Pi
                Browser — Sign in with Pi, then receive Test Pi.
              </p>
            </div>
            <Link to="/a2u" className="btn btn-primary">
              Open Test Pi A2U
            </Link>
          </div>
        </section>
      ) : null}

      <section className="section shell">
        <form className="search-panel" onSubmit={onSearch}>
          <div className="search-tabs" role="tablist" aria-label="Search type">
            {(
              [
                ["flights", "Flights"],
                ["hotels", "Hotels"],
                ["recharge", "Mobile Recharge"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "flights" && (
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

          {tab === "hotels" && (
            <div className="search-grid">
              <div className="field">
                <label htmlFor="city">City</label>
                <select id="city" value={city} onChange={(e) => setCity(e.target.value)}>
                  {cities.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="checkin">Check-in</label>
                <input id="checkin" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="hguests">Guests</label>
                <select id="hguests" value={guests} onChange={(e) => setGuests(e.target.value)}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="nights">Nights</label>
                <select id="nights" defaultValue="3">
                  {[1, 2, 3, 4, 5, 7].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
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
              <p className="pay-note" style={{ gridColumn: "1 / -1", margin: 0 }}>
                Looking for TV?{" "}
                <Link to="/recharge/dth" onClick={(e) => e.stopPropagation()}>
                  DTH Recharge
                </Link>
              </p>
            </div>
          )}

          <p className="sample-banner">
            <span className="badge badge-sample">Sample data</span>
            Demo inventory — no live airline or hotel APIs.
          </p>
        </form>
      </section>

      <section className="section shell" aria-labelledby="domestic-packages-heading">
        <div className="section-head">
          <span className="eyebrow">India</span>
          <h2 id="domestic-packages-heading">Domestic Packages</h2>
          <p>Curated journeys across India — same calm booking flow from browse to confirm.</p>
        </div>
        <div className="listing-grid">
          {domesticPackages.map((pkg) => (
            <Link key={pkg.id} to={`/explore/${pkg.id}`} className="listing-card">
              <img src={pkg.image} alt="" loading="lazy" />
              <div className="listing-body">
                <span className="listing-tag">Domestic</span>
                <h3>{pkg.title}</h3>
                <p className="ink-soft text-092">
                  {pkg.place} · {pkg.duration}
                </p>
                <div className="listing-footer">
                  <div className="listing-price-block">
                    <strong className="listing-price-label">{formatINR(pkg.price)}</strong>
                    <PiGcvPrice inr={pkg.price} />
                  </div>
                  <span className="btn-text">View →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section shell" aria-labelledby="international-packages-heading">
        <div className="section-head">
          <span className="eyebrow">Abroad</span>
          <h2 id="international-packages-heading">International Tour Packages</h2>
          <p>Handpicked getaways with flights, hotels, visas, and sightseeing — same calm booking flow from browse to confirm.</p>
        </div>
        <div className="listing-grid">
          {internationalPackages.map((pkg) => (
            <Link key={pkg.id} to={`/explore/${pkg.id}`} className="listing-card">
              <img src={pkg.image} alt="" loading="lazy" />
              <div className="listing-body">
                <span className="listing-tag listing-tag-intl">International</span>
                <h3>{pkg.title}</h3>
                <p className="ink-soft text-092">
                  {pkg.place} · {pkg.duration}
                </p>
                <ul className="package-inclusions">
                  {pkg.inclusions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <div className="listing-footer listing-footer-stack">
                  <div className="listing-price-block">
                    <strong className="listing-price-label">
                      {formatINR(pkg.price)}
                      <span className="price-pp"> /- per person</span>
                    </strong>
                    <PiGcvPrice inr={pkg.price} />
                  </div>
                  <span className="btn-text">View →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
