/** Public contact details — email is shown; phone digits stay off public text surfaces. */
export const CONTACT_EMAIL = "shubhamholidays01@gmail.com";
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

/** Existing business WhatsApp (E.164). Used for Support Tour Package booking links only — not shown as visible text. */
export const CONTACT_PHONE_E164 = "919372010677";

export function packageWhatsAppUrl(packageName: string): string {
  const text = `Hi, I want to book ${packageName} package`;
  return `https://wa.me/${CONTACT_PHONE_E164}?text=${encodeURIComponent(text)}`;
}
