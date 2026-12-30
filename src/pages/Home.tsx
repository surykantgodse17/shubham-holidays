import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Nav, type HomeService } from "../components/Nav";
import { Footer } from "../components/Footer";
import { TriplePrice } from "../components/TriplePrice";
import {
  domesticPackages,
  internationalPackages,
  pilgrimageDestinations,
} from "../data/mock";
import { BILL_MENU_GROUPS, FINANCE_MENU_ITEMS } from "../data/billCategories";
import { defaultCheckout, indiaHotelCities, resolveIndiaHotelCity } from "../data/indiaHotels";
import { indiaBusCities } from "../data/indiaBuses";
import { findAirportByCode } from "../data/airports";
import { AirportTypeahead } from "../components/AirportTypeahead";
import { useI18n } from "../i18n/I18nProvider";
import { NewYearCountdown } from "../components/NewYearCountdown";
import { ServiceIconColorGlyph } from "../components/ServiceIconColorGlyphs";
import type { ServiceIconId } from "../data/serviceShortcuts";

type Tab = HomeService;
type RechargeKind = "mobile" | "dth" | "fastag";

function TabColorIcon({ id }: { id: ServiceIconId }) {
  return (
    <span className="tab-color-icon" data-icon={id} aria-hidden>
      <ServiceIconColorGlyph id={id} className="service-icon-glyph" />
    </span>
  );
}

export function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("flights");
  const [from, setFrom] = useState("DEL");
  const [to, setTo] = useState("BOM");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cityInput, setCityInput] = useState("Mumbai");
  const [hotelCheckout, setHotelCheckout] = useState(() =>
    defaultCheckout(new Date().toISOString().slice(0, 10), 3),
  );
  const [hotelStars, setHotelStars] = useState("4");
  const [hotelAdults, setHotelAdults] = useState("2");
  const [hotelChildren, setHotelChildren] = useState("0");
  const [busFrom, setBusFrom] = useState("DEL");
  const [busTo, setBusTo] = useState("BOM");
  const [busPassengers, setBusPassengers] = useState("1");
  const [rechargeKind, setRechargeKind] = useState<RechargeKind>("mobile");
  const [billTarget, setBillTarget] = useState("/bills/electricity");
  const [financeTarget, setFinanceTarget] = useState("/bills/loan-repayment");
  const scrollRef = useRef<HTMLDivElement>(null);
  const menuSlotRef = useRef<HTMLDivElement>(null);
  const menuPinRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const state = location.state as { scrollTo?: string } | null;
    if (state?.scrollTo !== "packages") return;
    const t = window.setTimeout(() => {
      document.getElementById("home-packages")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(t);
  }, [location.state]);

  useEffect(() => {
    const scroller = scrollRef.current;
    const slot = menuSlotRef.current;
    const pinHost = menuPinRef.current;
    const menu = document.getElementById("home-service-menu");
    if (!scroller || !slot || !pinHost || !menu) return;

    const syncPinnedMenu = () => {
      const shouldPin = scroller.scrollTop > 0;
      if (shouldPin) {
        if (menu.parentElement !== pinHost) {
          slot.style.height = `${Math.ceil(menu.getBoundingClientRect().height)}px`;
          pinHost.appendChild(menu);
        }
        menu.classList.add("is-pinned");
      } else if (menu.parentElement !== slot) {
        slot.appendChild(menu);
        slot.style.height = "";
        menu.classList.remove("is-pinned");
      }
    };

    syncPinnedMenu();
    scroller.addEventListener("scroll", syncPinnedMenu, { passive: true });
    window.addEventListener("resize", syncPinnedMenu);
    return () => {
      scroller.removeEventListener("scroll", syncPinnedMenu);
      window.removeEventListener("resize", syncPinnedMenu);
      if (menu.parentElement !== slot) slot.appendChild(menu);
      slot.style.height = "";
      menu.classList.remove("is-pinned");
    };
  }, []);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    if (tab === "flights") {
      const qs = new URLSearchParams({ from, to, date });
      navigate(`/flights?${qs.toString()}`);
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
    } else if (tab === "buses") {
      if (busFrom === busTo) return;
      const pax = String(Math.min(6, Math.max(1, Number(busPassengers) || 1)));
      const qs = new URLSearchParams({
        from: busFrom,
        to: busTo,
        date,
        passengers: pax,
        guests: pax,
      });
      navigate(`/buses/results?${qs.toString()}`);
    } else if (tab === "bills") {
      navigate(billTarget);
    } else if (tab === "finance") {
      navigate(financeTarget);
    } else if (rechargeKind === "dth") {
      navigate("/recharge/dth");
    } else if (rechargeKind === "fastag") {
      navigate("/recharge/fastag");
    } else {
      navigate("/recharge");
    }
  }

  function selectHomeService(service: HomeService) {
    setTab(service);
    window.requestAnimationFrame(() => {
      const menu = document.querySelector("#home-service-menu");
      const scroller = scrollRef.current;
      if (!menu || !scroller) return;
      const top =
        menu.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        8;
      scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    });
  }

  return (
    <div className="home-shell">
      {/* Brand stays above the home scroll area so page content cannot slide under it. */}
      <Nav overHero menuBelowHero homeService={tab} onHomeService={selectHomeService} />
      <div className="home-menu-pin" ref={menuPinRef} />
      <div className="app-scroll" id="app-scroll" ref={scrollRef}>
    <div className="page page-support-clear-mobile">
      <div className="ny-banner-shell">
        <NewYearCountdown />
      </div>
      <section className="hero hero-with-overlay" aria-label="Shubham Holidays hero">
        <div
          className="hero-media hero-media-mainnet02"
          role="img"
          aria-label="Airplane flying over snow-capped mountain peaks above the clouds"
        />
        <div className="hero-overlay hero-overlay-ref">
          <div className="hero-copy shell">
            <img
              src="/logo-full.png"
              alt=""
              className="hero-copy-logo"
              width={160}
              height={70}
              decoding="async"
            />
            {/* Dedicated plane in the logo→title gap — reliable on mobile (bg crop is fragile). */}
            <img
              src="/hero-plane.png"
              alt=""
              className="hero-plane"
              width={313}
              height={93}
              decoding="async"
              aria-hidden="true"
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

      <div className="home-service-menu-slot" ref={menuSlotRef}>
        <div id="home-service-menu" className="home-service-menu" />
      </div>

      <section className="section shell">
        <form className="search-panel home-search-panel" onSubmit={onSearch}>
          {tab === "flights" && (
            <>
              <div className="search-grid search-grid-trip">
                <div className="field">
                  <label htmlFor="from">{t("flights.from")}</label>
                  <AirportTypeahead id="from" value={from} onChange={setFrom} required />
                </div>
                <div className="field">
                  <label htmlFor="to">{t("flights.to")}</label>
                  <AirportTypeahead id="to" value={to} onChange={setTo} required />
                </div>
                <div className="field">
                  <label htmlFor="date">{t("flights.date")}</label>
                  <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
                </div>
              </div>
              <div className="flights-cta-row">
                <button
                  className="btn btn-sea flights-cta-btn"
                  type="button"
                  onClick={() => {
                    if (!findAirportByCode(from) || !findAirportByCode(to)) return;
                    if (from === to) return;
                    const qs = new URLSearchParams({ from, to, date });
                    navigate(`/flights?${qs.toString()}`);
                  }}
                >
                  Search flights
                </button>
              </div>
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

          {tab === "buses" && (
            <div className="search-grid">
              <div className="field">
                <label htmlFor="home-bus-from">From</label>
                <select
                  id="home-bus-from"
                  value={busFrom}
                  onChange={(e) => setBusFrom(e.target.value)}
                >
                  {indiaBusCities.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="home-bus-to">To</label>
                <select id="home-bus-to" value={busTo} onChange={(e) => setBusTo(e.target.value)}>
                  {indiaBusCities.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="home-bus-date">Travel date</label>
                <input
                  id="home-bus-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="home-bus-passengers">Passengers</label>
                <select
                  id="home-bus-passengers"
                  value={busPassengers}
                  onChange={(e) => setBusPassengers(e.target.value)}
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <button className="btn btn-primary" type="submit">
                Search buses
              </button>
            </div>
          )}

          {tab === "recharge" && (
            <div className="recharge-search">
              <div className="search-tabs search-subtabs" role="tablist" aria-label="Recharge type">
                {(
                  [
                    ["mobile", "Mobile Recharge", "mobile-recharge"],
                    ["dth", "DTH", "dth"],
                    ["fastag", t("nav.rechargeFastag"), "fastag"],
                  ] as const
                ).map(([id, label, icon]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={rechargeKind === id}
                    onClick={() => setRechargeKind(id)}
                  >
                    <TabColorIcon id={icon} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {rechargeKind === "mobile" ? (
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
              ) : rechargeKind === "dth" ? (
                <div className="search-grid search-grid-compact">
                  <div className="field">
                    <label htmlFor="dth-q">DTH operators</label>
                    <input
                      id="dth-q"
                      readOnly
                      value="Tata Play · Airtel Digital · Dish TV · d2h · Sun Direct"
                      aria-label="DTH operators Tata Play, Airtel Digital, Dish TV, d2h, and Sun Direct"
                    />
                  </div>
                  <button className="btn btn-primary" type="submit">
                    Open DTH Recharge
                  </button>
                </div>
              ) : (
                <div className="search-grid search-grid-compact">
                  <div className="field">
                    <label htmlFor="fastag-q">{t("nav.rechargeFastag")}</label>
                    <input
                      id="fastag-q"
                      readOnly
                      value="Choose your FASTag issuer"
                      aria-label="FASTag recharge"
                    />
                  </div>
                  <button className="btn btn-primary" type="submit">
                    Open FASTag
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === "bills" && (
            <div className="search-grid search-grid-compact">
              <div className="field">
                <label htmlFor="bill-category">Category</label>
                <select
                  id="bill-category"
                  value={billTarget}
                  onChange={(e) => setBillTarget(e.target.value)}
                >
                  {BILL_MENU_GROUPS.map((group) => (
                    <optgroup key={group.id} label={group.label}>
                      {group.items.map((item) => (
                        <option key={item.id} value={item.to}>
                          {item.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <button className="btn btn-primary" type="submit">
                Open Bill Payment
              </button>
            </div>
          )}

          {tab === "finance" && (
            <div className="search-grid search-grid-compact">
              <div className="field">
                <label htmlFor="finance-category">{t("nav.finance")}</label>
                <select
                  id="finance-category"
                  value={financeTarget}
                  onChange={(e) => setFinanceTarget(e.target.value)}
                >
                  {FINANCE_MENU_ITEMS.map((item) => (
                    <option key={item.id} value={item.to}>
                      {t(item.navKey)}
                    </option>
                  ))}
                </select>
              </div>
              <button className="btn btn-primary" type="submit">
                Open Finance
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
                    <TriplePrice inr={pkg.price} />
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
            <Link key={d.id} to={d.href} className="dest-tile">
              <img src={d.image} alt={d.name} loading="lazy" />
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
                    <TriplePrice inr={pkg.price} perPerson />
                  </div>
                  <span className="btn-text">{t("cta.viewDetails")}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
      <Footer />
      </div>
    </div>
  );
}
