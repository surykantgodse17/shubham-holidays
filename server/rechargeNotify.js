/**
 * Admin new-order notifications (email via Resend; optional WhatsApp).
 * Never invent secrets. Fail-soft — callers must not fail the booking if notify fails.
 *
 * Email:
 *   RECHARGE_NOTIFY_EMAIL + RESEND_API_KEY (optional RESEND_FROM;
 *   default from: Shubham Holidays <onboarding@resend.dev>)
 *
 * WhatsApp (optional):
 *   RECHARGE_NOTIFY_WHATSAPP_TO
 *   + WHATSAPP_API_URL + WHATSAPP_API_TOKEN
 *   OR TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_WHATSAPP_FROM
 */

function emailConfigured() {
  const to = String(process.env.RECHARGE_NOTIFY_EMAIL || "").trim();
  const key = String(process.env.RESEND_API_KEY || "").trim();
  return Boolean(to && key);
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
    requiredIfWanted: {
      email: ["RECHARGE_NOTIFY_EMAIL", "RESEND_API_KEY", "optional RESEND_FROM"],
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
    case "recharge":
      return "Mobile Recharge";
    case "listing":
      return "Tour Package";
    default:
      return String(kind || "Booking");
  }
}

function formatAmountLine(amountInr, amountPi) {
  const inr = Number(amountInr);
  const pi = Number(amountPi);
  const parts = [];
  if (Number.isFinite(inr) && inr > 0) parts.push(`₹${inr}`);
  if (Number.isFinite(pi) && pi > 0) parts.push(`${pi} π`);
  return parts.length ? parts.join(" / ") : "—";
}

function buildAdminOrderText(payload) {
  const type = bookingTypeLabel(payload.bookingType || payload.kind);
  const lines = [
    `New ${type} order`,
    `Booking type: ${type}`,
    `Order / Booking ID: ${payload.orderId || payload.bookingId || "—"}`,
    `Customer: ${payload.customerName || payload.guestName || "—"}`,
    `Email / contact: ${payload.customerEmail || payload.email || "—"}`,
    `Details: ${payload.details || payload.title || "—"}`,
    `Amount: ${formatAmountLine(payload.amountInr, payload.amountPi)}`,
    `Payment method: ${payload.paymentMethod || "—"}`,
    `Status: ${payload.status || "—"}`,
  ];
  if (payload.mobile) lines.splice(5, 0, `Mobile: ${payload.mobile}`);
  if (payload.company) lines.splice(6, 0, `Company: ${payload.company}`);
  if (payload.extra) lines.push(String(payload.extra).slice(0, 500));
  return lines.join("\n");
}

/** Send via Resend; throws on non-2xx with status in message. Returns { status, id }. */
export async function sendResendEmail(to, subject, text) {
  const key = String(process.env.RESEND_API_KEY || "").trim();
  const from = String(process.env.RESEND_FROM || "Shubham Holidays <onboarding@resend.dev>").trim();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  const bodyText = await res.text().catch(() => "");
  let parsed = null;
  try {
    parsed = bodyText ? JSON.parse(bodyText) : null;
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    const err = new Error(
      `Resend failed (${res.status}): ${bodyText.slice(0, 300) || res.statusText}`,
    );
    err.status = res.status;
    err.resendBody = bodyText.slice(0, 300);
    throw err;
  }
  return { status: res.status, id: parsed?.id || "" };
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

/**
 * Best-effort admin new-order notify for any booking type.
 * @returns {{ emailSent: boolean, whatsappSent: boolean, error: string, skipped: boolean, emailStatus?: number }}
 */
export async function notifyAdminNewOrder(payload) {
  const type = bookingTypeLabel(payload.bookingType || payload.kind);
  const orderId = payload.orderId || payload.bookingId || "—";
  const text = buildAdminOrderText(payload);
  const subject = `New ${type} order · ${orderId}`;
  let emailSent = false;
  let whatsappSent = false;
  let emailStatus;
  const errors = [];

  const emailTo = String(process.env.RECHARGE_NOTIFY_EMAIL || "").trim();
  if (emailTo && emailConfigured()) {
    try {
      const sent = await sendResendEmail(emailTo, subject, text);
      emailSent = true;
      emailStatus = sent.status;
    } catch (err) {
      emailStatus = err?.status;
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  const waTo = String(process.env.RECHARGE_NOTIFY_WHATSAPP_TO || "").trim();
  if (waTo && whatsappConfigured()) {
    try {
      if (String(process.env.WHATSAPP_API_URL || "").trim()) {
        await sendWhatsAppHttp(waTo, text);
      } else {
        await sendTwilioWhatsApp(waTo, text);
      }
      whatsappSent = true;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  return {
    emailSent,
    whatsappSent,
    emailStatus,
    error: errors.join(" | ").slice(0, 500),
    skipped: !emailConfigured() && !whatsappConfigured(),
    env: rechargeNotifyEnvStatus(),
  };
}

/** Recharge-specific wrapper (keeps existing call sites). */
export async function notifyNewRechargeOrder(order) {
  return notifyAdminNewOrder({
    bookingType: "recharge",
    kind: "recharge",
    orderId: `Order No. ${order.orderNo}`,
    bookingId: String(order.orderNo),
    customerName: order.mobile,
    customerEmail: "",
    mobile: order.mobile,
    company: order.company,
    details: `${order.company} prepaid recharge`,
    amountInr: order.amountInr,
    paymentMethod: order.paymentMethod,
    status: order.status || "PENDING",
  });
}
