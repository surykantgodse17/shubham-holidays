import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { isPiSandbox } from "../lib/pi";
import { BILL_CATEGORIES } from "../data/billCategories";

type NavProps = {
  /** On the home page the header sits under the hero photo. */
  belowHero?: boolean;
};

export function Nav({ belowHero = false }: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [billsOpen, setBillsOpen] = useState(false);
  const showTestPi = isPiSandbox();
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
    <header className={`nav${belowHero ? " nav-below-hero" : ""}${scrolled ? " scrolled" : ""}`}>
      <div className="nav-stack">
        <div className="nav-brand-row">
          <Link to="/" className="site-brand" onClick={closeAll}>
            <img
              src="/logo-full.png"
              alt=""
              className="site-brand-logo"
              width={56}
              height={56}
              decoding="async"
            />
            <span className="site-brand-text">SHUBHAM HOLIDAYS</span>
          </Link>
          <button
            className="menu-btn"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span />
          </button>
        </div>

        <nav className={`nav-links${open ? " open" : ""}`} aria-label="Primary">
          <NavLink to="/" end onClick={closeAll}>
            Home
          </NavLink>
          <NavLink to="/flights" onClick={closeAll}>
            Flights
          </NavLink>
          <NavLink to="/hotels" onClick={closeAll}>
            Hotels
          </NavLink>
          <NavLink to="/buses" onClick={closeAll}>
            Bus Booking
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
              Recharge
            </button>
            <div className="nav-submenu" role="menu" aria-label="Recharge">
              <NavLink to="/recharge" end role="menuitem" className="nav-sublink" onClick={closeAll}>
                Mobile Recharge
              </NavLink>
              <NavLink
                to="/recharge/dth"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                DTH Recharge
              </NavLink>
              <NavLink
                to="/recharge/fastag"
                role="menuitem"
                className="nav-sublink"
                onClick={closeAll}
              >
                FASTag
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
              Bill Payment
            </button>
            <div
              className="nav-submenu nav-submenu-bills"
              role="menu"
              aria-label="Bill Payment"
            >
              <NavLink to="/bills" end role="menuitem" className="nav-sublink" onClick={closeAll}>
                All categories
              </NavLink>
              {BILL_CATEGORIES.map((c) => (
                <NavLink
                  key={c.slug}
                  to={`/bills/${c.slug}`}
                  role="menuitem"
                  className="nav-sublink"
                  onClick={closeAll}
                >
                  {c.short}
                </NavLink>
              ))}
            </div>
          </div>
          <NavLink to="/bookings" onClick={closeAll}>
            My bookings
          </NavLink>
          {showTestPi ? (
            <NavLink to="/a2u" className="nav-test-pi" onClick={closeAll}>
              Test Pi A2U
            </NavLink>
          ) : null}
          <NavLink to="/contact" onClick={closeAll}>
            Contact
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
