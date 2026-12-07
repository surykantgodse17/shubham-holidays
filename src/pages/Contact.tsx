import { OfficeTiming } from "../components/OfficeTiming";
import { CONTACT_EMAIL, CONTACT_MAILTO } from "../lib/contact";

export function Contact() {
  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Get in touch</span>
        <h1>Contact Us</h1>
        <p>
          Email us or use the green Support button for FAQ answers and Request a Call Back.
          We do not publish phone, WhatsApp, or office address on this site.
        </p>
        <OfficeTiming className="ink-soft mt-085" />
      </div>

      <div className="shell contact-grid mt-125">
        <a className="contact-card" href={CONTACT_MAILTO}>
          <span className="contact-card-icon" aria-hidden>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 7 9-7" />
            </svg>
          </span>
          <h2>Email</h2>
          <p className="ink-soft">Write to us for packages, quotes, and booking help.</p>
          <strong className="contact-card-value">{CONTACT_EMAIL}</strong>
          <span className="btn-text">Open email app →</span>
        </a>

        <div className="contact-card contact-card-static">
          <span className="contact-card-icon" aria-hidden>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
              <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.2L4 17.2V4h16v12z" />
            </svg>
          </span>
          <h2>Support / Call Back</h2>
          <p className="ink-soft">
            Open the floating Support chat for FAQs, or Talk to Human → Request a Call Back
            (Name, Mobile, Reason).
          </p>
          <strong className="contact-card-value">Pi Payment Only</strong>
          <span className="btn-text">Use bottom-right Support →</span>
        </div>
      </div>
    </div>
  );
}
