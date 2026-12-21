/**
 * Admin + customer booking emails and optional WhatsApp to admin.
 * Fail-soft — callers must never fail the booking if notify fails.
 *
 * Email (Resend):
 *   RECHARGE_NOTIFY_EMAIL + RESEND_API_KEY
 *   Sender is fixed: Shubham Holidays <orders@shubham-holidays.com>
 *   Reply-To: shubhamholidays01@gmail.com
 *
 * A missing API key skips mail. The booking or recharge still succeeds.
 * No key belongs in source. RESEND_FROM is not read.
 *
 * While testing is on, customer-facing transactional email is paused.
 * To start sending customer mail again, set CUSTOMER_EMAIL_PAUSED to false.
 * Admin notification mail (RECHARGE_NOTIFY_EMAIL) and the admin test mail
 * stay on. A skipped customer send never fails the booking or order.
 */

const SENDER_NAME = "Shubham Holidays";
const SENDER_EMAIL = "orders@shubham-holidays.com";
const REPLY_TO_EMAIL = "shubhamholidays01@gmail.com";
const SENDER_FROM = `${SENDER_NAME} <${SENDER_EMAIL}>`;

/**
 * Testing pause: customer booking, recharge, DTH, bill, and FASTag mail.
 * Flip to false to resume customer sends. Admin inbox mail is unchanged.
 */
export const CUSTOMER_EMAIL_PAUSED = true;

export function customerEmailPaused() {
  return CUSTOMER_EMAIL_PAUSED;
}

function resendApiKey() {
  return String(process.env.RESEND_API_KEY || "").trim();
}

/** Sender for Resend. Never falls back to another provider or env From. */
function senderIdentity() {
  return { name: SENDER_NAME, email: SENDER_EMAIL, from: SENDER_FROM };
}

function emailConfigured() {
  const to = String(process.env.RECHARGE_NOTIFY_EMAIL || "").trim();
  return Boolean(to && resendApiKey());
}

function whatsappConfigured() {
  const to = String(process.env.RECHARGE_NOTIFY_WHATSAPP_TO || "").trim();
  if (!to) return false;
  if (
    String(process.env.WHATSAPP_API_URL || "").trim() &&
    String(process.env.WHATSAPP_API_TOKEN || "").trim()
  ) {
    return true;
  }
  return Boolean(
    String(process.env.TWILIO_ACCOUNT_SID || "").trim() &&
      String(process.env.TWILIO_AUTH_TOKEN || "").trim() &&
      String(process.env.TWILIO_WHATSAPP_FROM || "").trim(),
  );
}

export function rechargeNotifyEnvStatus() {
  return {
    emailConfigured: emailConfigured(),
    whatsappConfigured: whatsappConfigured(),
    senderConfigured: Boolean(senderIdentity().email),
    requiredIfWanted: {
      email: ["RECHARGE_NOTIFY_EMAIL", "RESEND_API_KEY"],
      whatsapp: [
        "RECHARGE_NOTIFY_WHATSAPP_TO",
        "WHATSAPP_API_URL + WHATSAPP_API_TOKEN",
        "— or — TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM",
      ],
    },
  };
}

export function bookingTypeLabel(kind) {
  switch (String(kind || "").toLowerCase()) {
    case "flight":
      return "Flights";
    case "hotel":
      return "Hotels";
    case "bus":
      return "Bus Booking";
    case "recharge":
      return "Mobile Recharge";
    case "dth":
      return "DTH Recharge";
    case "bill":
    case "bill-payment":
      return "Bill Payment";
    case "fastag":
      return "FASTag Recharge";
    case "listing":
      return "Tour Package";
    default:
      return String(kind || "Booking");
  }
}

function rechargeNotifyKind(order) {
  const st = String(order?.serviceType || "").toLowerCase();
  if (st === "dth") return "dth";
  if (st === "bill") return "bill";
  if (st === "fastag") return "fastag";
  return "recharge";
}

function rechargeNotifyDetails(order) {
  const st = String(order?.serviceType || "mobile").toLowerCase();
  if (st === "dth") return `${order.company} DTH recharge`;
  if (st === "fastag") return `${order.company} FASTag · ${order.bbpsCategory || "fastag"}`;
  if (st === "bill") {
    return `${order.company} bill · ${order.bbpsCategory || "bill"}${
      order.bbpsBillNumber ? ` · Bill ${order.bbpsBillNumber}` : ""
    }`;
  }
  return `${order.company} prepaid recharge`;
}

function formatAmountLine(amountInr, amountPi) {
  const inr = Number(amountInr);
  const pi = Number(amountPi);
  const parts = [];
  if (Number.isFinite(inr) && inr > 0) parts.push(`₹${inr}`);
  if (Number.isFinite(pi) && pi > 0) parts.push(`${pi} π`);
  return parts.length ? parts.join(" / ") : "—";
}

function buildOrderLines(payload, { forCustomer = false } = {}) {
  const type = bookingTypeLabel(payload.bookingType || payload.kind);
  const lines = [
    forCustomer ? `Shubham Holidays — ${type} update` : `New ${type} order`,
    `Booking type: ${type}`,
    `Order / Booking ID: ${payload.orderId || payload.bookingId || "—"}`,
  ];
  if (!forCustomer) {
    lines.push(`Customer: ${payload.customerName || payload.guestName || "—"}`);
    lines.push(`Email / contact: ${payload.customerEmail || payload.email || "—"}`);
  } else {
    lines.push(`Name: ${payload.customerName || payload.guestName || "—"}`);
  }
  if (payload.mobile) lines.push(`Mobile: ${payload.mobile}`);
  if (payload.company) lines.push(`Company: ${payload.company}`);
  lines.push(`Details: ${payload.details || payload.title || "—"}`);
  lines.push(`Amount: ${formatAmountLine(payload.amountInr, payload.amountPi)}`);
  lines.push(`Payment method: ${payload.paymentMethod || "—"}`);
  lines.push(`Status: ${payload.status || "—"}`);
  if (payload.circle) lines.push(`Circle: ${payload.circle}`);
  if (payload.refundPending) lines.push("Refund: pending (admin action required)");
  if (payload.transactionId) lines.push(`Transaction ID: ${payload.transactionId}`);
  if (payload.extra) lines.push(String(payload.extra).slice(0, 500));
  if (forCustomer) {
    lines.push("");
    lines.push("Thank you for choosing Shubham Holidays.");
  }
  return lines.join("\n");
}

function plainTextAsHtml(text) {
  const escaped = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<div style="white-space:pre-wrap;font-family:sans-serif">${escaped}</div>`;
}

function redactSecret(value, secret) {
  const text = String(value || "");
  if (!secret) return text;
  return text.split(secret).join("[redacted]");
}

/**
 * Send one message through Resend.
 * Throws on a missing sender address or a non-2xx response. Returns { status, id }.
 * Does not call the network when the API key is missing.
 */
export async function sendTransactionalEmail(to, subject, text) {
  const key = resendApiKey();
  if (!key) {
    const err = new Error("Email failed: mail is not configured");
    err.status = 0;
    throw err;
  }
  const sender = senderIdentity();
  if (!sender.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender.email)) {
    const err = new Error("Email failed: sender address is not configured");
    err.status = 0;
    throw err;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: sender.from,
      reply_to: REPLY_TO_EMAIL,
      to: [to],
      subject,
      text,
      html: plainTextAsHtml(text),
    }),
  });
  const bodyText = await res.text().catch(() => "");
  let parsed = null;
  try {
    parsed = bodyText ? JSON.parse(bodyText) : null;
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const safe = redactSecret(bodyText, key).slice(0, 300);
    const err = new Error(`Email failed (${res.status}): ${safe || res.statusText}`);
    err.status = res.status;
    throw err;
  }
  return { status: res.status, id: String(parsed?.id || "") };
}

const ADMIN_TEST_MAIL_TO = "shubhamholidays01@gmail.com";
const ADMIN_TEST_MAIL_SUBJECT = "SHUBHAM HOLIDAYS test mail";
const ADMIN_TEST_MAIL_TEXT = "This is a SHUBHAM HOLIDAYS test mail.";

/** One hardcoded test message. From and Reply-To come from sendTransactionalEmail. */
export async function sendAdminTestMail() {
  return sendTransactionalEmail(ADMIN_TEST_MAIL_TO, ADMIN_TEST_MAIL_SUBJECT, ADMIN_TEST_MAIL_TEXT);
}

async function sendWhatsAppHttp(to, text) {
  const url = String(process.env.WHATSAPP_API_URL || "").trim();
  const token = String(process.env.WHATSAPP_API_TOKEN || "").trim();
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ to, text, message: text }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`WhatsApp API failed (${res.status}): ${body.slice(0, 200)}`);
  }
}

async function sendTwilioWhatsApp(to, text) {
  const sid = String(process.env.TWILIO_ACCOUNT_SID || "").trim();
  const token = String(process.env.TWILIO_AUTH_TOKEN || "").trim();
  const from = String(process.env.TWILIO_WHATSAPP_FROM || "").trim();
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");
  const body = new URLSearchParams({
    From: from.startsWith("whatsapp:") ? from : `whatsapp:${from}`,
    To: to.startsWith("whatsapp:") ? to : `whatsapp:${to}`,
    Body: text,
  });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Twilio WhatsApp failed (${res.status}): ${errText.slice(0, 200)}`);
  }
}

function looksLikeEmail(value) {
  const e = String(value || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !e.endsWith(".local");
}

/**
 * Fail-soft admin (+ optional customer) email for any booking type.
 */
export async function notifyAdminNewOrder(payload) {
  const type = bookingTypeLabel(payload.bookingType || payload.kind);
  const orderId = payload.orderId || payload.bookingId || "—";
  const status = String(payload.status || "—");
  const adminText = buildOrderLines(payload, { forCustomer: false });
  const customerText = buildOrderLines(payload, { forCustomer: true });
  const adminSubject = `New ${type} order · ${orderId}`;
  const statusUp = String(status || "").toUpperCase();
  const refundPending = Boolean(payload.refundPending);
  const customerSubject =
    statusUp === "SUCCESSFUL"
      ? `Recharge Successful · ${orderId}`
      : statusUp === "REFUND_PENDING" || (statusUp === "FAILED" && refundPending)
        ? `Recharge failed — refund pending · ${orderId}`
        : statusUp === "REFUNDED"
          ? `Recharge refunded · ${orderId}`
          : statusUp === "PROVIDER_PENDING"
            ? `Recharge in progress · ${orderId}`
            : statusUp === "FAILED" || statusUp.includes("FAILED")
              ? type.toLowerCase().includes("recharge")
                ? `Recharge failed · ${orderId}`
                : `${type} failed — refund pending · ${orderId}`
              : `${type} confirmation · ${orderId}`;

  let adminEmailSent = false;
  let customerEmailSent = false;
  let whatsappSent = false;
  let adminEmailStatus;
  let customerEmailStatus;
  let adminEmailId = "";
  let customerEmailId = "";
  const errors = [];

  const adminTo = String(process.env.RECHARGE_NOTIFY_EMAIL || "").trim();
  if (adminTo && emailConfigured()) {
    try {
      const sent = await sendTransactionalEmail(adminTo, adminSubject, adminText);
      adminEmailSent = true;
      adminEmailStatus = sent.status;
      adminEmailId = sent.id || "";
    } catch (err) {
      adminEmailStatus = err?.status;
      errors.push(`admin: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const customerTo = String(payload.customerEmail || payload.email || "").trim();
  const sendCustomer =
    !customerEmailPaused() &&
    payload.notifyCustomer !== false &&
    looksLikeEmail(customerTo) &&
    emailConfigured();
  if (sendCustomer) {
    try {
      const sent = await sendTransactionalEmail(customerTo, customerSubject, customerText);
      customerEmailSent = true;
      customerEmailStatus = sent.status;
      customerEmailId = sent.id || "";
    } catch (err) {
      customerEmailStatus = err?.status;
      errors.push(`customer: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const waTo = String(process.env.RECHARGE_NOTIFY_WHATSAPP_TO || "").trim();
  if (waTo && whatsappConfigured()) {
    try {
      if (String(process.env.WHATSAPP_API_URL || "").trim()) {
        await sendWhatsAppHttp(waTo, adminText);
      } else {
        await sendTwilioWhatsApp(waTo, adminText);
      }
      whatsappSent = true;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  return {
    emailSent: adminEmailSent,
    adminEmailSent,
    customerEmailSent,
    whatsappSent,
    adminEmailStatus,
    customerEmailStatus,
    adminEmailId,
    customerEmailId,
    emailStatus: adminEmailStatus,
    error: errors.join(" | ").slice(0, 500),
    skipped: !emailConfigured() && !whatsappConfigured(),
    env: rechargeNotifyEnvStatus(),
  };
}

/** Recharge / bill new-order wrapper. */
export async function notifyNewRechargeOrder(order) {
  const kind = rechargeNotifyKind(order);
  return notifyAdminNewOrder({
    bookingType: kind,
    kind,
    orderId: `Order No. ${order.orderNo}`,
    bookingId: String(order.orderNo),
    customerName: order.bbpsCustomerName || order.customerName || order.mobile,
    customerEmail: order.customerEmail || "",
    mobile: order.customerMobile || order.mobile,
    company: order.company,
    circle: order.circle || order.bbpsCategory || "",
    details: rechargeNotifyDetails(order),
    amountInr: order.amountInr,
    paymentMethod: order.paymentMethod,
    status: order.status || "PENDING",
    notifyCustomer: true,
  });
}

/** Recharge / bill final status mail to admin + customer. */
export async function notifyRechargeStatus(order) {
  const kind = rechargeNotifyKind(order);
  return notifyAdminNewOrder({
    bookingType: kind,
    kind,
    orderId: `Order No. ${order.orderNo}`,
    bookingId: String(order.orderNo),
    customerName: order.bbpsCustomerName || order.customerName || order.mobile,
    customerEmail: order.customerEmail || "",
    mobile: order.customerMobile || order.mobile,
    company: order.company,
    circle: order.circle || order.bbpsCategory || "",
    details: rechargeNotifyDetails(order),
    amountInr: order.amountInr,
    paymentMethod: order.paymentMethod,
    status: order.status,
    refundPending: Boolean(order.refundPending),
    transactionId: order.transactionId || "",
    notifyCustomer: true,
  });
}
