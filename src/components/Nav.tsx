import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MenuIconGrid } from "./MenuIconGrid";
import { ServiceIconColorGlyph } from "./ServiceIconColorGlyphs";
import { billCategoryIconId, type ServiceIconId } from "../data/serviceShortcuts";
import { PiGcvCalculator, PiGcvCalculatorButton } from "./PiGcvCalculator";
import { BILL_MENU_GROUPS, FINANCE_MENU_ITEMS, isFinanceBillPath } from "../data/billCategories";

type NavProps = {
  /** On the home page the header sits under the hero photo. */
  belowHero?: boolean;
  /** Home hero: menu + brand sit on top of the background photo. */
  overHero?: boolean;
};

function NavColorIcon({ id }: { id: ServiceIconId }) {
  return (
    <span className="nav-color-icon" data-icon={id} aria-hidden>
      <ServiceIconColorGlyph id={id} className="service-icon-glyph" />
    </span>
  );
}

function NavSubIcon({ id }: { id: ServiceIconId }) {
  return (
    <span className="nav-sub-icon" data-icon={id} aria-hidden>
      <ServiceIconColorGlyph id={id} className="service-icon-glyph" />
    </span>
  );
}

export function Nav({ belowHero = false, overHero = false }: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [billsOpen, setBillsOpen] = useState(false);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const { t } = useI18n();
  const { pathname } = useLocation();
  const rechargeActive = pathname === "/recharge" || pathname.startsWith("/recharge/");
  const financeActive = isFinanceBillPath(pathname);
  const billsActive =
    !financeActive && (pathname === "/bills" || pathname.startsWith("/bills/"));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
    setRechargeOpen(false);
    setBillsOpen(false);
    setFinanceOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function closeAll() {
    setOpen(false);
    setRechargeOpen(false);
    setBillsOpen(false);
    setFinanceOpen(false);
  }

  function openCalculator() {
    closeAll();
    setCalcOpen(true);
  }

  const billItems = BILL_MENU_GROUPS.flatMap((group) => group.items);

  return (
    <header
      className={`nav${belowHero ? " nav-below-hero" : ""}${overHero ? " nav-over-hero" : ""}${scrolled && !overHero ? " scrolled" : ""}${open ? " nav-menu-open" : ""}`}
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
          <div className="nav-brand-actions">
            <PiGcvCalculatorButton
              className="nav-calc-btn nav-calc-btn-mobile"
              onClick={openCalculator}
            />
            <button
              className="menu-btn"
              aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={open}
              aria-controls="site-menu-grid"
              onClick={() => setOpen((v) => !v)}
            >
              <span />
            </button>
          </div>
        </div>

        <nav className="nav-links nav-links-slim nav-links-colorful" aria-label="Primary">
          <NavLink to="/" end className="nav-link nav-link-home" onClick={closeAll}>
            {t("nav.home")}
          </NavLink>
          <NavLink to="/flights" className="nav-link nav-link-flights has-service-icon" onClick={closeAll}>
            <NavColorIcon id="flight" />
            <span className="nav-menu-label">{t("nav.flights")}</span>
          </NavLink>
          <NavLink to="/hotels" className="nav-link nav-link-hotels has-service-icon" onClick={closeAll}>
            <NavColorIcon id="hotel" />
            <span className="nav-menu-label">{t("nav.hotels")}</span>
          </NavLink>
          <NavLink to="/buses" className="nav-link nav-link-buses has-service-icon" onClick={closeAll}>
            <NavColorIcon id="bus" />
            <span className="nav-menu-label">{t("nav.busBooking")}</span>
          </NavLink>

          <div
            className={`nav-item-has-sub${rechargeOpen ? " open" : ""}${rechargeActive ? " active" : ""}`}
            onMouseEnter={() => setRechargeOpen(true)}
            onMouseLeave={() => setRechargeOpen(false)}
          >
            <button
              type="button"
              className={`nav-link nav-link-recharge has-service-icon${rechargeActive ? " active" : ""}`}
              aria-expanded={rechargeOpen}
              aria-haspopup="true"
              onClick={() => setRechargeOpen((v) => !v)}
            >
              <NavColorIcon id="mobile-recharge" />
              <span className="nav-menu-label">{t("nav.recharge")}</span>
            </button>
            <div className="nav-submenu nav-submenu-recharge" role="menu" aria-label={t("nav.recharge")}>
              <NavLink to="/recharge" end role="menuitem" className="nav-sublink has-service-icon" onClick={closeAll}>
                <NavSubIcon id="mobile-recharge" />
                <span>{t("nav.rechargeMobile")}</span>
              </NavLink>
              <NavLink to="/recharge/dth" role="menuitem" className="nav-sublink has-service-icon" onClick={closeAll}>
                <NavSubIcon id="dth" />
                <span>{t("nav.rechargeDth")}</span>
              </NavLink>
              <NavLink to="/recharge/fastag" role="menuitem" className="nav-sublink has-service-icon" onClick={closeAll}>
                <NavSubIcon id="fastag" />
                <span>{t("nav.rechargeFastag")}</span>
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
              className={`nav-link nav-link-bills has-service-icon${billsActive ? " active" : ""}`}
              aria-expanded={billsOpen}
              aria-haspopup="true"
              onClick={() => setBillsOpen((v) => !v)}
            >
              <NavColorIcon id="utility-bill" />
              <span className="nav-menu-label">{t("nav.bills")}</span>
            </button>
            <div className="nav-submenu nav-submenu-bills" role="menu" aria-label={t("nav.bills")}>
              <div className="nav-bill-items">
                {billItems.map((item) => (
                  <NavLink
                    key={item.id}
                    to={item.to}
                    role="menuitem"
                    className="nav-sublink has-service-icon"
                    onClick={closeAll}
                  >
                    <NavSubIcon id={item.billSlug ? billCategoryIconId(item.billSlug) : "utility-bill"} />
                    <span>{t(item.navKey)}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          </div>

          <div
            className={`nav-item-has-sub nav-item-finance${financeOpen ? " open" : ""}${financeActive ? " active" : ""}`}
            onMouseEnter={() => setFinanceOpen(true)}
            onMouseLeave={() => setFinanceOpen(false)}
          >
            <button
              type="button"
              className={`nav-link nav-link-finance has-service-icon${financeActive ? " active" : ""}`}
              aria-expanded={financeOpen}
              aria-haspopup="true"
              onClick={() => setFinanceOpen((v) => !v)}
            >
              <NavColorIcon id="loan" />
              <span className="nav-menu-label">{t("nav.finance")}</span>
            </button>
            <div className="nav-submenu nav-submenu-finance" role="menu" aria-label={t("nav.finance")}>
              {FINANCE_MENU_ITEMS.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.to}
                  role="menuitem"
                  className="nav-sublink has-service-icon"
                  onClick={closeAll}
                >
                  <NavSubIcon id={item.billSlug ? billCategoryIconId(item.billSlug) : "loan"} />
                  <span>{t(item.navKey)}</span>
                </NavLink>
              ))}
            </div>
          </div>

          <NavLink to="/bookings" className="nav-link nav-link-bookings" onClick={closeAll}>
            {t("nav.bookings")}
          </NavLink>
          <PiGcvCalculatorButton
            className="nav-calc-btn nav-calc-btn-desktop"
            onClick={openCalculator}
          />
          <LanguageSwitcher overHero={overHero} />
        </nav>
      </div>

      {open ? (
        <div id="site-menu-grid" className="nav-menu-panel" role="dialog" aria-modal="true" aria-label={t("nav.openMenu")}>
          <div className="nav-menu-panel-inner">
            <MenuIconGrid onNavigate={closeAll} />
            <div className="nav-menu-panel-lang">
              <LanguageSwitcher overHero={overHero} />
            </div>
          </div>
        </div>
      ) : null}

      <PiGcvCalculator open={calcOpen} onClose={() => setCalcOpen(false)} />
    </header>
  );
}
