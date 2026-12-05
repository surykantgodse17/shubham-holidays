import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";

type NavProps = {
  /** On the home page the header sits under the hero photo. */
  belowHero?: boolean;
  /** Home hero: menu + brand sit on top of the background photo. */
  overHero?: boolean;
};

export function Nav({ belowHero = false, overHero = false }: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`nav${belowHero ? " nav-below-hero" : ""}${overHero ? " nav-over-hero" : ""}${scrolled && !overHero ? " scrolled" : ""}`}
    >
      <div className="nav-stack">
        <div className="nav-brand-row">
          <Link to="/" className="site-brand" onClick={() => setOpen(false)}>
            <img
              src="/logo-full.png"
              alt=""
              className="site-brand-logo"
              width={44}
              height={44}
              decoding="async"
            />
            <span className="site-brand-text">SHUBHAM HOLIDAYS</span>
          </Link>
          <button
            className="menu-btn"
            aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span />
          </button>
        </div>

        <nav className={`nav-links nav-links-slim nav-links-colorful${open ? " open" : ""}`} aria-label="Primary">
          <NavLink to="/" end className="nav-link nav-link-home" onClick={() => setOpen(false)}>
            {t("nav.home")}
          </NavLink>
          <NavLink to="/flights" className="nav-link nav-link-flights" onClick={() => setOpen(false)}>
            {t("nav.flights")}
          </NavLink>
          <NavLink to="/hotels" className="nav-link nav-link-hotels" onClick={() => setOpen(false)}>
            {t("nav.hotels")}
          </NavLink>
          <NavLink to="/recharge" className="nav-link nav-link-recharge" onClick={() => setOpen(false)}>
            {t("nav.recharge")}
          </NavLink>
          <NavLink to="/bookings" className="nav-link nav-link-bookings" onClick={() => setOpen(false)}>
            {t("nav.bookings")}
          </NavLink>
          <NavLink to="/contact" className="nav-link nav-link-contact" onClick={() => setOpen(false)}>
            {t("nav.contact")}
          </NavLink>
          <Link
            to="/flights"
            className={`btn btn-primary nav-cta${overHero ? "" : " nav-cta-solid"}`}
            onClick={() => setOpen(false)}
          >
            {t("nav.planTrip")}
          </Link>
          <LanguageSwitcher overHero={overHero} />
        </nav>
      </div>
    </header>
  );
}
