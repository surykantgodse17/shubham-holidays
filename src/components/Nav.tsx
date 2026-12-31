import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MenuIconGrid } from "./MenuIconGrid";
import { ServiceIconColorGlyph } from "./ServiceIconColorGlyphs";
import { billCategoryIconId, type ServiceIconId } from "../data/serviceShortcuts";
import { PiGcvCalculator, PiGcvCalculatorButton } from "./PiGcvCalculator";
import { BILL_MENU_GROUPS, FINANCE_MENU_ITEMS, isFinanceBillPath } from "../data/billCategories";

export type HomeService = "flights" | "hotels" | "buses" | "recharge" | "bills" | "finance";

type NavProps = {
  /** On the home page the header sits under the hero photo. */
  belowHero?: boolean;
  /** Home hero: menu + brand sit on top of the background photo. */
  overHero?: boolean;
  /** Home only: place the service menu below the hero photo. */
  menuBelowHero?: boolean;
  /** Home only: which booking form the menu has selected. */
  homeService?: HomeService;
  /** Home only: switch the booking form instead of leaving the page. */
  onHomeService?: (service: HomeService) => void;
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

export function Nav({
  belowHero = false,
  overHero = false,
  menuBelowHero = false,
  homeService,
  onHomeService,
}: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [billsOpen, setBillsOpen] = useState(false);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const [menuHost, setMenuHost] = useState<HTMLElement | null>(null);
  const { t } = useI18n();
  const { pathname } = useLocation();
  const rechargeActive =
    homeService === "recharge" || pathname === "/recharge" || pathname.startsWith("/recharge/");
  const financeActive = homeService === "finance" || isFinanceBillPath(pathname);
  const billsActive =
    homeService === "bills" ||
    (!financeActive && (pathname === "/bills" || pathname.startsWith("/bills/")));

  useEffect(() => {
    const onScroll = () => {
      const root = document.getElementById("app-scroll");
      setScrolled((root ? root.scrollTop : window.scrollY) > 8);
    };
    onScroll();
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  useEffect(() => {
    setOpen(false);
    setRechargeOpen(false);
    setBillsOpen(false);
    setFinanceOpen(false);
  }, [pathname]);

  useLayoutEffect(() => {
    if (!menuBelowHero) {
      setMenuHost(null);
      return;
    }
    setMenuHost(document.getElementById("home-service-menu"));
  }, [menuBelowHero, pathname]);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const syncHeight = () => {
      header.style.setProperty("--nav-h", `${Math.ceil(header.getBoundingClientRect().height)}px`);
    };
    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(header);
    window.addEventListener("resize", syncHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncHeight);
    };
  }, [open, rechargeOpen, billsOpen, financeOpen]);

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

  function chooseHomeService(event: { preventDefault: () => void }, service: HomeService) {
    if (!onHomeService) {
      closeAll();
      return;
    }
    event.preventDefault();
    closeAll();
    onHomeService(service);
  }

  function openCalculator() {
    closeAll();
    setCalcOpen(true);
  }

  const billItems = BILL_MENU_GROUPS.flatMap((group) => group.items);

  const serviceMenu = (
        <nav
          className={`nav-links nav-links-slim nav-links-colorful${rechargeOpen || billsOpen || financeOpen ? " nav-links-drop-open" : ""}`}
          aria-label="Primary"
        >
          <NavLink to="/" end className="nav-link nav-link-home has-service-icon" onClick={closeAll}>
            <NavColorIcon id="home" />
            <span className="nav-menu-label">{t("nav.home")}</span>
          </NavLink>
          <NavLink
            to="/flights"
            className={`nav-link nav-link-flights has-service-icon${homeService === "flights" ? " active" : ""}`}
            onClick={(event) => chooseHomeService(event, "flights")}
          >
            <NavColorIcon id="flight" />
            <span className="nav-menu-label">{t("nav.flights")}</span>
          </NavLink>
          <NavLink
            to="/hotels"
            className={`nav-link nav-link-hotels has-service-icon${homeService === "hotels" ? " active" : ""}`}
            onClick={(event) => chooseHomeService(event, "hotels")}
          >
            <NavColorIcon id="hotel" />
            <span className="nav-menu-label">{t("nav.hotels")}</span>
          </NavLink>
          <NavLink
            to="/buses"
            className={`nav-link nav-link-buses has-service-icon${homeService === "buses" ? " active" : ""}`}
            onClick={(event) => chooseHomeService(event, "buses")}
          >
            <NavColorIcon id="bus" />
            <span className="nav-menu-label">{t("nav.busBooking")}</span>
          </NavLink>

          <div
            className={`nav-item-has-sub${rechargeOpen ? " open" : ""}${rechargeActive ? " active" : ""}`}
            onMouseEnter={() => {
              setRechargeOpen(true);
              setBillsOpen(false);
              setFinanceOpen(false);
            }}
            onMouseLeave={() => setRechargeOpen(false)}
          >
            <button
              type="button"
              className={`nav-link nav-link-recharge has-service-icon${rechargeActive ? " active" : ""}`}
              aria-expanded={rechargeOpen}
              aria-haspopup="true"
              onClick={() => {
                setBillsOpen(false);
                setFinanceOpen(false);
                setRechargeOpen((v) => !v);
                onHomeService?.("recharge");
              }}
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
            onMouseEnter={() => {
              setBillsOpen(true);
              setRechargeOpen(false);
              setFinanceOpen(false);
            }}
            onMouseLeave={() => setBillsOpen(false)}
          >
            <button
              type="button"
              className={`nav-link nav-link-bills has-service-icon${billsActive ? " active" : ""}`}
              aria-expanded={billsOpen}
              aria-haspopup="true"
              onClick={() => {
                setRechargeOpen(false);
                setFinanceOpen(false);
                setBillsOpen((v) => !v);
                onHomeService?.("bills");
              }}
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
            onMouseEnter={() => {
              setFinanceOpen(true);
              setRechargeOpen(false);
              setBillsOpen(false);
            }}
            onMouseLeave={() => setFinanceOpen(false)}
          >
            <button
              type="button"
              className={`nav-link nav-link-finance has-service-icon${financeActive ? " active" : ""}`}
              aria-expanded={financeOpen}
              aria-haspopup="true"
              onClick={() => {
                setRechargeOpen(false);
                setBillsOpen(false);
                setFinanceOpen((v) => !v);
                onHomeService?.("finance");
              }}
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

          <NavLink to="/bookings" className="nav-link nav-link-bookings has-service-icon" onClick={closeAll}>
            <NavColorIcon id="bookings" />
            <span className="nav-menu-label">{t("nav.bookings")}</span>
          </NavLink>
          <div className="nav-calc-admin">
            <PiGcvCalculatorButton
              className="nav-link nav-link-calc has-service-icon"
              onClick={openCalculator}
              showLabel
            />
            <NavLink to="/admin" className="nav-link nav-link-admin has-service-icon" onClick={closeAll}>
              <span className="nav-color-icon nav-admin-icon" data-icon="admin" aria-hidden>
                <svg viewBox="0 0 24 24" width="20" height="20" className="service-icon-glyph">
                  <circle cx="12" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path
                    d="M5.6 19.2c.7-3.2 3.2-5 6.4-5s5.7 1.8 6.4 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="nav-menu-label">{t("nav.admin")}</span>
            </NavLink>
          </div>
        </nav>
  );

  return (
    <header
      ref={headerRef}
      className={`nav${belowHero ? " nav-below-hero" : ""}${overHero ? " nav-over-hero" : ""}${scrolled && !overHero ? " scrolled" : ""}${open ? " nav-menu-open" : ""}`}
    >
      <div className="nav-stack">
        <div className="nav-brand-row">
          <Link to="/" className="site-brand" onClick={closeAll}>
            <img
              src="/logo-full.png"
              alt=""
              className="site-brand-logo"
              width={96}
              height={96}
              decoding="async"
            />
            <span className="site-brand-copy">
              <span className="site-brand-text">SHUBHAM HOLIDAYS</span>
              <span className="site-brand-tagline">EXPLORE THE WORLD WITH US</span>
            </span>
          </Link>
          <div className="nav-brand-actions">
            <button
              className="menu-btn"
              aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={open}
              aria-controls="site-menu-grid"
              onClick={() => setOpen((v) => !v)}
            >
              <span />
            </button>
            <LanguageSwitcher overHero={overHero} />
          </div>
        </div>

        {menuBelowHero ? null : serviceMenu}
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
      {menuBelowHero && menuHost ? createPortal(serviceMenu, menuHost) : null}
    </header>
  );
}
