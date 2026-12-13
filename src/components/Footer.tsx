import { Link } from "react-router-dom";
import { CONTACT_EMAIL, CONTACT_MAILTO } from "../lib/contact";
import { useI18n } from "../i18n/I18nProvider";
import { OfficeTiming } from "./OfficeTiming";

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="footer">
      <div className="shell footer-inner">
        <div className="footer-brand">
          <img
            src="/logo-full.png"
            alt="Shubham Holidays"
            className="footer-logo"
            width={160}
            height={70}
            decoding="async"
          />
          <p className="footer-brand-name">Shubham Holidays</p>
          <p className="footer-tagline">{t("footer.tagline")}</p>
        </div>
        <div className="footer-links">
          <Link to="/flights">{t("nav.flights")}</Link>
          <Link to="/hotels">{t("nav.hotels")}</Link>
          <Link to="/buses">{t("nav.busBooking")}</Link>
          <Link to="/recharge">{t("nav.recharge")}</Link>
          <Link to="/bookings">{t("footer.bookings")}</Link>
          <Link to="/contact">{t("nav.contact")}</Link>
          <Link to="/privacy">{t("footer.privacy")}</Link>
          <Link to="/terms">{t("footer.terms")}</Link>
        </div>
        <div className="footer-contact">
          <h3 className="footer-contact-title">{t("footer.contact")}</h3>
          <a className="footer-contact-link" href={CONTACT_MAILTO}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 7 9-7" />
            </svg>
            <span>{CONTACT_EMAIL}</span>
          </a>
          <OfficeTiming className="footer-callback-hint" />
          <p className="footer-callback-hint">
            Need a call? Use the green <strong>Support</strong> button → Talk to Human.
          </p>
        </div>
      </div>
    </footer>
  );
}
