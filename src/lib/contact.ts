/** Public contact details — email is shown; phone digits stay off-page (WhatsApp only). */
export const CONTACT_EMAIL = "shubhamholidays01@gmail.com";
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

/** Existing business WhatsApp number (E.164 digits). Not shown as visible text on the site. */
export const CONTACT_PHONE_E164 = "919372010677";
export const CONTACT_WHATSAPP_URL = `https://wa.me/${CONTACT_PHONE_E164}`;

export function whatsappChatUrl(prefill = "Hi Shubham Holidays,"): string {
  const q = encodeURIComponent(prefill);
  return `${CONTACT_WHATSAPP_URL}?text=${q}`;
}
