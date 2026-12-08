/**
 * Optional new-order notifications for recharge admins.
 * Never invent secrets. No-ops when provider env vars are missing.
 *
 * Email (either path):
 *   RECHARGE_NOTIFY_EMAIL
 *   + RESEND_API_KEY  (optional RESEND_FROM)
 *   OR SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 *
 * WhatsApp (either path):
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

function orderMessage(order) {
  return [
    `New recharge order PENDING`,
    `Order No. ${order.orderNo}`,
    `Number: ${order.mobile}`,
    `Company: ${order.company}`,
    `Amount: ₹${order.amountInr}`,
    `Payment: ${order.paymentMethod}`,
  ].join("\n");
}

async function sendResendEmail(to, subject, text) {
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
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend failed (${res.status}): ${body.slice(0, 200)}`);
  }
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

/** Best-effort notify; returns { emailSent, whatsappSent, error }. */
export async function notifyNewRechargeOrder(order) {
  const text = orderMessage(order);
  const subject = `New recharge Order No. ${order.orderNo}`;
  let emailSent = false;
  let whatsappSent = false;
  const errors = [];

  const emailTo = String(process.env.RECHARGE_NOTIFY_EMAIL || "").trim();
  if (emailTo && emailConfigured()) {
    try {
      await sendResendEmail(emailTo, subject, text);
      emailSent = true;
    } catch (err) {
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
    error: errors.join(" | ").slice(0, 500),
    skipped: !emailConfigured() && !whatsappConfigured(),
  };
}
