import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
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
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const { t } = useI18n();
  const { pathname } = useLocation();
  const rechargeActive = pathname === "/recharge" || pathname.startsWith("/recharge/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setRechargeOpen(false);
  }, [pathname]);

  function closeAll() {
    setOpen(false);
    setRechargeOpen(false);
  }

  return (
    <header
      className={`nav${belowHero ? " nav-below-hero" : ""}${overHero ? " nav-over-hero" : ""}${scrolled && !overHero ? " scrolled" : ""}`}
    >
      <div className="nav-stack">
        <div className="nav-brand-row">
          <Link to="/" className="site-brand" onClick={closeAll}>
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
          <NavLink to="/" end className="nav-link nav-link-home" onClick={closeAll}>
            {t("nav.home")}
          </NavLink>
          <NavLink to="/flights" className="nav-link nav-link-flights" onClick={closeAll}>
            {t("nav.flights")}
          </NavLink>
          <NavLink to="/hotels" className="nav-link nav-link-hotels" onClick={closeAll}>
            {t("nav.hotels")}
          </NavLink>

          <div
            className={`nav-item-has-sub${rechargeOpen ? " open" : ""}${rechargeActive ? " active" : ""}`}
            onMouseEnter={() => setRechargeOpen(true)}
            onMouseLeave={() => setRechargeOpen(false)}
          >
            <button
              type="button"
              className={`nav-link nav-link-recharge${rechargeActive ? " active" : ""}`}
              aria-expanded={rechargeOpen}
              aria-haspopup="true"
              onClick={() => setRechargeOpen((v) => !v)}
            >
              {t("nav.recharge")}
            </button>
            <div className="nav-submenu" role="menu" aria-label={t("nav.recharge")}>
              <NavLink
                to="/recharge"
                end
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.rechargeMobile")}
              </NavLink>
              <NavLink
                to="/recharge/dth"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.rechargeDth")}
              </NavLink>
            </div>
          </div>

          <NavLink to="/bookings" className="nav-link nav-link-bookings" onClick={closeAll}>
            {t("nav.bookings")}
          </NavLink>
          <NavLink to="/contact" className="nav-link nav-link-contact" onClick={closeAll}>
            {t("nav.contact")}
          </NavLink>
          <Link
            to="/flights"
            className={`btn btn-primary nav-cta${overHero ? "" : " nav-cta-solid"}`}
            onClick={closeAll}
          >
            {t("nav.planTrip")}
          </Link>
          <LanguageSwitcher overHero={overHero} />
        </nav>
      </div>
    </header>
  );
}
