/**
 * Mobile + DTH recharge orders — PENDING until admin marks SUCCESSFUL / FAILED.
 */

import crypto from "node:crypto";
import { sql } from "./db.js";
import { requireFlightTicketAdmin } from "./adminAuth.js";
import {
  notifyNewRechargeOrder,
  notifyRechargeStatus,
  rechargeNotifyEnvStatus,
} from "./rechargeNotify.js";

export const RECHARGE_SCREENSHOT_MAX_BYTES = 1_800_000;

const MOBILE_RE = /^[6-9]\d{9}$/;
const DTH_SUBSCRIBER_RE = /^\d{6,16}$/;
const AMOUNT_MIN = 10;
const AMOUNT_MAX_MOBILE = 10000;
const AMOUNT_MAX_DTH = 50000;
const MOBILE_COMPANIES = new Set(["Airtel", "Jio", "Vi (Vodafone)"]);
const DTH_COMPANIES = new Set([
  "Tata Play",
  "Airtel Digital TV",
  "Dish TV",
  "d2h",
  "Sun Direct",
]);

export { requireFlightTicketAdmin as requireRechargeAdmin };

function newId() {
  return `ro-${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
}

const SELECT_PUBLIC = `id, order_no, mobile, company, amount_inr, payment_method, status,
            transaction_id, customer_email, created_at, updated_at, completed_at,
            coalesce(service_type, 'mobile') as service_type,
            coalesce(customer_mobile, '') as customer_mobile`;

const SELECT_ADMIN = `id, order_no, mobile, company, amount_inr, payment_method, status,
            transaction_id, customer_email, created_at, updated_at, completed_at, is_new,
            pi_payment_id, pi_txid, notify_email_sent, notify_whatsapp_sent, notify_error,
            (screenshot is not null) as has_screenshot, screenshot_filename, pi_uid,
            coalesce(service_type, 'mobile') as service_type,
            coalesce(customer_mobile, '') as customer_mobile`;

function mapRow(row, { includeAdmin = false } = {}) {
  if (!row) return null;
  const serviceType =
    String(row.service_type || "mobile")
      .trim()
      .toLowerCase() === "dth"
      ? "dth"
      : "mobile";
  const base = {
    id: row.id,
    orderNo: Number(row.order_no),
    mobile: row.mobile,
    subscriberId: serviceType === "dth" ? row.mobile : "",
    company: row.company,
    serviceType,
    customerMobile: row.customer_mobile || "",
    amountInr: Number(row.amount_inr) || 0,
    paymentMethod: row.payment_method,
    status: row.status,
    transactionId: row.transaction_id || "",
    customerEmail: row.customer_email || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at || null,
  };
  if (!includeAdmin) return base;
  return {
    ...base,
    isNew: Boolean(row.is_new),
    hasScreenshot: Boolean(row.has_screenshot ?? row.screenshot),
    screenshotFilename: row.screenshot_filename || "",
    piPaymentId: row.pi_payment_id || "",
    piTxid: row.pi_txid || "",
    piUid: row.pi_uid || "",
    notifyEmailSent: Boolean(row.notify_email_sent),
    notifyWhatsappSent: Boolean(row.notify_whatsapp_sent),
    notifyError: row.notify_error || "",
  };
}

export async function createRechargeOrder(input) {
  const serviceType =
    String(input.serviceType || input.type || "mobile")
      .trim()
      .toLowerCase() === "dth"
      ? "dth"
      : "mobile";

  const company = String(input.company || "").trim();
  let accountId = "";
  let customerMobile = "";
  let amountMax = AMOUNT_MAX_MOBILE;

  if (serviceType === "dth") {
    amountMax = AMOUNT_MAX_DTH;
    if (!DTH_COMPANIES.has(company)) {
      const err = new Error("Choose Tata Play, Airtel Digital TV, Dish TV, d2h, or Sun Direct.");
      err.status = 400;
      throw err;
    }
    accountId = String(input.subscriberId || input.mobile || input.number || "").replace(/\D/g, "");
    if (!DTH_SUBSCRIBER_RE.test(accountId)) {
      const err = new Error("Enter a valid DTH subscriber / VC ID (6–16 digits).");
      err.status = 400;
      throw err;
    }
    customerMobile = String(input.customerMobile || "").replace(/\D/g, "").slice(0, 10);
    if (customerMobile && !MOBILE_RE.test(customerMobile)) {
      const err = new Error("Customer mobile must be a valid 10-digit Indian number.");
      err.status = 400;
      throw err;
    }
  } else {
    accountId = String(input.mobile || "").replace(/\D/g, "");
    if (!MOBILE_RE.test(accountId)) {
      const err = new Error("Enter a valid 10-digit Indian mobile number.");
      err.status = 400;
      throw err;
    }
    if (!MOBILE_COMPANIES.has(company)) {
      const err = new Error("Choose Airtel, Jio, or Vi (Vodafone).");
      err.status = 400;
      throw err;
    }
  }

  const amountInr = Number(input.amountInr);
  if (!Number.isInteger(amountInr) || amountInr < AMOUNT_MIN || amountInr > amountMax) {
    const err = new Error(`Amount must be an integer from ${AMOUNT_MIN} to ${amountMax}.`);
    err.status = 400;
    throw err;
  }
  const paymentMethod = String(input.paymentMethod || "").trim();
  if (paymentMethod !== "Pi") {
    const err = new Error("Payment method must be Pi.");
    err.status = 400;
    throw err;
  }

  const customerEmail = String(input.customerEmail || input.email || "")
    .trim()
    .slice(0, 160);
  const piUid = String(input.piUid || "").trim().slice(0, 120);

  const id = newId();
  const rows = await sql(
    `insert into recharge_orders (
       id, mobile, company, amount_inr, payment_method, status,
       pi_payment_id, pi_txid, customer_email, pi_uid, is_new, service_type, customer_mobile
     ) values ($1,$2,$3,$4,$5,'PENDING',$6,$7,$8,$9,true,$10,$11)
     returning ${SELECT_ADMIN}`,
    [
      id,
      accountId,
      company,
      amountInr,
      paymentMethod,
      String(input.piPaymentId || "").slice(0, 120),
      String(input.piTxid || "").slice(0, 120),
      customerEmail,
      piUid,
      serviceType,
      customerMobile,
    ],
  );
  const order = mapRow(rows[0], { includeAdmin: true });

  const notify = await notifyNewRechargeOrder(order);
  if (notify.emailSent || notify.whatsappSent || notify.error) {
    await sql(
      `update recharge_orders
       set notify_email_sent = $2,
           notify_whatsapp_sent = $3,
           notify_error = $4,
           updated_at = now()
       where id = $1`,
      [id, notify.emailSent, notify.whatsappSent, notify.error || ""],
    );
    order.notifyEmailSent = notify.emailSent;
    order.notifyWhatsappSent = notify.whatsappSent;
    order.notifyError = notify.error || "";
  }

  const fresh = await sql(`select ${SELECT_ADMIN} from recharge_orders where id = $1`, [id]);
  return {
    order: mapRow(fresh[0], { includeAdmin: false }),
    notify: { ...notify, env: rechargeNotifyEnvStatus() },
  };
}

export async function getRechargeOrderPublic(orderNo) {
  const no = Number(orderNo);
  if (!Number.isInteger(no) || no < 1001) {
    const err = new Error("Invalid Order No.");
    err.status = 400;
    throw err;
  }
  const rows = await sql(
    `select ${SELECT_PUBLIC} from recharge_orders where order_no = $1 limit 1`,
    [no],
  );
  if (!rows[0]) {
    const err = new Error("Order not found.");
    err.status = 404;
    throw err;
  }
  return mapRow(rows[0], { includeAdmin: false });
}

export async function listRechargeOrdersAdmin() {
  const rows = await sql(
    `select ${SELECT_ADMIN}
     from recharge_orders
     order by created_at desc
     limit 200`,
  );
  return {
    orders: rows.map((r) => mapRow(r, { includeAdmin: true })),
    notifyEnv: rechargeNotifyEnvStatus(),
  };
}

export async function completeRechargeOrderAdmin(input) {
  const orderNo = Number(input.orderNo);
  if (!Number.isInteger(orderNo) || orderNo < 1001) {
    const err = new Error("Invalid Order No.");
    err.status = 400;
    throw err;
  }
  const status = String(input.status || "").toUpperCase();
  if (status !== "SUCCESSFUL" && status !== "FAILED") {
    const err = new Error("Status must be SUCCESSFUL or FAILED.");
    err.status = 400;
    throw err;
  }
  const transactionId = String(input.transactionId || "").trim().slice(0, 120);
  if (status === "SUCCESSFUL" && !transactionId) {
    const err = new Error("Enter Transaction ID for a successful recharge.");
    err.status = 400;
    throw err;
  }

  let screenshotBuf = null;
  let screenshotFilename = "";
  let screenshotType = "";
  const b64 = String(input.screenshotBase64 || "")
    .replace(/^data:[^;]+;base64,/i, "")
    .trim();
  if (b64) {
    try {
      screenshotBuf = Buffer.from(b64, "base64");
    } catch {
      const err = new Error("Invalid screenshot encoding.");
      err.status = 400;
      throw err;
    }
    if (!screenshotBuf.length || screenshotBuf.length > RECHARGE_SCREENSHOT_MAX_BYTES) {
      const err = new Error(
        `Screenshot must be between 1 byte and ${Math.floor(RECHARGE_SCREENSHOT_MAX_BYTES / 1024)} KB.`,
      );
      err.status = 413;
      throw err;
    }
    screenshotFilename = String(input.screenshotFilename || "screenshot.jpg")
      .replace(/[^\w.\-()+ ]+/g, "_")
      .slice(0, 120);
    screenshotType = String(input.screenshotContentType || "image/jpeg").slice(0, 80);
  }

  const existing = await sql(`select id, status from recharge_orders where order_no = $1 limit 1`, [
    orderNo,
  ]);
  if (!existing[0]) {
    const err = new Error("Order not found.");
    err.status = 404;
    throw err;
  }
  if (existing[0].status !== "PENDING") {
    const err = new Error(`Order already ${existing[0].status}.`);
    err.status = 409;
    throw err;
  }

  const rows = await sql(
    `update recharge_orders
     set status = $2,
         transaction_id = $3,
         screenshot = coalesce($4, screenshot),
         screenshot_filename = case when $4 is null then screenshot_filename else $5 end,
         screenshot_content_type = case when $4 is null then screenshot_content_type else $6 end,
         is_new = false,
         updated_at = now(),
         completed_at = now()
     where order_no = $1
     returning ${SELECT_ADMIN}`,
    [orderNo, status, transactionId, screenshotBuf, screenshotFilename, screenshotType],
  );
  const order = mapRow(rows[0], { includeAdmin: true });

  try {
    await notifyRechargeStatus(order);
  } catch {
    /* fail-soft */
  }

  return order;
}
