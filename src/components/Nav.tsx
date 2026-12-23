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
  const [billsOpen, setBillsOpen] = useState(false);
  const { t } = useI18n();
  const { pathname } = useLocation();
  const rechargeActive = pathname === "/recharge" || pathname.startsWith("/recharge/");
  const billsActive = pathname === "/bills" || pathname.startsWith("/bills/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setRechargeOpen(false);
    setBillsOpen(false);
  }, [pathname]);

  function closeAll() {
    setOpen(false);
    setRechargeOpen(false);
    setBillsOpen(false);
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
          <NavLink to="/buses" className="nav-link nav-link-buses" onClick={closeAll}>
            {t("nav.busBooking")}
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
              <NavLink
                to="/recharge/fastag"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.rechargeFastag")}
              </NavLink>
            </div>
          </div>

          <div
            className={`nav-item-has-sub nav-item-bills${billsOpen ? " open" : ""}${billsActive ? " active" : ""}`}
            onMouseEnter={() => setBillsOpen(true)}
            onMouseLeave={() => setBillsOpen(false)}
          >
            <button
              type="button"
              className={`nav-link nav-link-bills${billsActive ? " active" : ""}`}
              aria-expanded={billsOpen}
              aria-haspopup="true"
              onClick={() => setBillsOpen((v) => !v)}
            >
              {t("nav.bills")}
            </button>
            <div className="nav-submenu nav-submenu-bills" role="menu" aria-label={t("nav.bills")}>
              <NavLink to="/bills" end role="menuitem" className="nav-sublink" onClick={closeAll}>
                {t("nav.billsAll")}
              </NavLink>
              <NavLink
                to="/bills/electricity"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.billsElectricity")}
              </NavLink>
              <NavLink to="/bills/water" role="menuitem" className="nav-sublink" onClick={closeAll}>
                {t("nav.billsWater")}
              </NavLink>
              <NavLink to="/bills/gas" role="menuitem" className="nav-sublink" onClick={closeAll}>
                {t("nav.billsGas")}
              </NavLink>
              <NavLink
                to="/bills/lpg-gas"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.billsLpg")}
              </NavLink>
              <NavLink
                to="/bills/broadband-postpaid"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.billsBroadband")}
              </NavLink>
              <NavLink
                to="/bills/mobile-postpaid"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.billsMobilePostpaid")}
              </NavLink>
              <NavLink
                to="/bills/landline-postpaid"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.billsLandline")}
              </NavLink>
              <NavLink
                to="/bills/cable-tv"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.billsCable")}
              </NavLink>
              <NavLink
                to="/bills/credit-card"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                {t("nav.billsCreditCard")}
              </NavLink>
            </div>
          </div>

          <NavLink to="/bookings" className="nav-link nav-link-bookings" onClick={closeAll}>
            {t("nav.bookings")}
          </NavLink>
          <NavLink to="/admin" className="nav-link nav-link-admin" onClick={closeAll}>
            {t("nav.admin")}
          </NavLink>
          <LanguageSwitcher overHero={overHero} />
        </nav>
      </div>
    </header>
  );
}
