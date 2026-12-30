import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { PiGcvCalculator, PiGcvCalculatorButton } from "./PiGcvCalculator";
import { ServiceIconBadge } from "./ServiceIconBadge";
import { BILL_MENU_GROUPS, FINANCE_MENU_ITEMS, isFinanceBillPath } from "../data/billCategories";
import { billCategoryIconId, type ServiceIconId } from "../data/serviceShortcuts";

function NavMenuIcon({ id }: { id: ServiceIconId }) {
  return <ServiceIconBadge id={id} size="menu" />;
}

function NavMenuLabel({ icon, children }: { icon?: ServiceIconId; children: ReactNode }) {
  return (
    <>
      {icon ? <NavMenuIcon id={icon} /> : null}
      <span className="nav-menu-label">{children}</span>
    </>
  );
}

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
    setRechargeOpen(false);
    setBillsOpen(false);
    setFinanceOpen(false);
  }, [pathname]);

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
          <div className="nav-brand-actions">
            <PiGcvCalculatorButton
              className="nav-calc-btn nav-calc-btn-mobile"
              onClick={openCalculator}
            />
            <button
              className="menu-btn"
              aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <span />
            </button>
          </div>
        </div>

        <nav className={`nav-links nav-links-slim nav-links-colorful${open ? " open" : ""}`} aria-label="Primary">
          <NavLink to="/" end className="nav-link nav-link-home" onClick={closeAll}>
            {t("nav.home")}
          </NavLink>
          <NavLink to="/flights" className="nav-link nav-link-flights has-service-icon" onClick={closeAll}>
            <NavMenuLabel icon="flight">{t("nav.flights")}</NavMenuLabel>
          </NavLink>
          <NavLink to="/hotels" className="nav-link nav-link-hotels has-service-icon" onClick={closeAll}>
            <NavMenuLabel icon="hotel">{t("nav.hotels")}</NavMenuLabel>
          </NavLink>
          <NavLink to="/buses" className="nav-link nav-link-buses has-service-icon" onClick={closeAll}>
            <NavMenuLabel icon="bus">{t("nav.busBooking")}</NavMenuLabel>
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
              <NavMenuLabel icon="mobile-recharge">{t("nav.recharge")}</NavMenuLabel>
            </button>
            <div className="nav-submenu" role="menu" aria-label={t("nav.recharge")}>
              <NavLink
                to="/recharge"
                end
                role="menuitem"
                className="nav-sublink has-service-icon"
                onClick={closeAll}
              >
                <NavMenuLabel icon="mobile-recharge">{t("nav.rechargeMobile")}</NavMenuLabel>
              </NavLink>
              <NavLink
                to="/recharge/dth"
                role="menuitem"
                className="nav-sublink has-service-icon"
                onClick={closeAll}
              >
                <NavMenuLabel icon="dth">{t("nav.rechargeDth")}</NavMenuLabel>
              </NavLink>
              <NavLink
                to="/recharge/fastag"
                role="menuitem"
                className="nav-sublink has-service-icon"
                onClick={closeAll}
              >
                <NavMenuLabel icon="fastag">{t("nav.rechargeFastag")}</NavMenuLabel>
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
              <NavMenuLabel icon="utility-bill">{t("nav.bills")}</NavMenuLabel>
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
                    <NavMenuLabel icon={item.billSlug ? billCategoryIconId(item.billSlug) : "utility-bill"}>
                      {t(item.navKey)}
                    </NavMenuLabel>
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
              <NavMenuLabel icon="utility-bill">{t("nav.finance")}</NavMenuLabel>
            </button>
            <div className="nav-submenu nav-submenu-finance" role="menu" aria-label={t("nav.finance")}>
              {FINANCE_MENU_ITEMS.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.to}
                  role="menuitem"
                  className="nav-sublink"
                  onClick={closeAll}
                >
                  {t(item.navKey)}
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
      <PiGcvCalculator open={calcOpen} onClose={() => setCalcOpen(false)} />
    </header>
  );
}
