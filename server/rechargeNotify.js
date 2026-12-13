/**
 * Admin + customer booking emails (Resend) and optional WhatsApp to admin.
 * Fail-soft — callers must never fail the booking if notify fails.
 *
 * Email:
 *   RECHARGE_NOTIFY_EMAIL + RESEND_API_KEY
 *   optional RESEND_FROM (default: Shubham Holidays <onboarding@resend.dev>)
 *
 * Caveat: onboarding@resend.dev can only deliver to the Resend account owner.
 * Customer delivery requires a verified domain and RESEND_FROM on that domain.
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
    resendFrom:
      String(process.env.RESEND_FROM || "").trim() ||
      "Shubham Holidays <onboarding@resend.dev> (default — owner-only until verified domain)",
    requiredIfWanted: {
      email: ["RECHARGE_NOTIFY_EMAIL", "RESEND_API_KEY", "optional RESEND_FROM"],
      whatsapp: [
        "RECHARGE_NOTIFY_WHATSAPP_TO",
        "WHATSAPP_API_URL + WHATSAPP_API_TOKEN",
        "— or — TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM",
      ],
      customerDelivery:
        "Verified Resend domain + RESEND_FROM on that domain (onboarding@resend.dev cannot mail customers)",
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

/** Send via Resend; throws on non-2xx. Returns { status, id }. */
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
      const sent = await sendResendEmail(adminTo, adminSubject, adminText);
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
    payload.notifyCustomer !== false && looksLikeEmail(customerTo) && emailConfigured();
  if (sendCustomer) {
    try {
      const sent = await sendResendEmail(customerTo, customerSubject, customerText);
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
