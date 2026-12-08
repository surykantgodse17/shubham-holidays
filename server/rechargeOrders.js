/**
 * Mobile recharge orders — PENDING until admin marks SUCCESSFUL / FAILED.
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
const AMOUNT_MIN = 10;
const AMOUNT_MAX = 10000;
const COMPANIES = new Set(["Airtel", "Jio", "Vi (Vodafone)"]);

export { requireFlightTicketAdmin as requireRechargeAdmin };

function newId() {
  return `ro-${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
}

function mapRow(row, { includeAdmin = false } = {}) {
  if (!row) return null;
  const base = {
    id: row.id,
    orderNo: Number(row.order_no),
    mobile: row.mobile,
    company: row.company,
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
    notifyEmailSent: Boolean(row.notify_email_sent),
    notifyWhatsappSent: Boolean(row.notify_whatsapp_sent),
    notifyError: row.notify_error || "",
  };
}

export async function createRechargeOrder(input) {
  const mobile = String(input.mobile || "").replace(/\D/g, "");
  if (!MOBILE_RE.test(mobile)) {
    const err = new Error("Enter a valid 10-digit Indian mobile number.");
    err.status = 400;
    throw err;
  }
  const company = String(input.company || "").trim();
  if (!COMPANIES.has(company)) {
    const err = new Error("Choose Airtel, Jio, or Vi (Vodafone).");
    err.status = 400;
    throw err;
  }
  const amountInr = Number(input.amountInr);
  if (!Number.isInteger(amountInr) || amountInr < AMOUNT_MIN || amountInr > AMOUNT_MAX) {
    const err = new Error(`Amount must be an integer from ${AMOUNT_MIN} to ${AMOUNT_MAX}.`);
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
       pi_payment_id, pi_txid, customer_email, pi_uid, is_new
     ) values ($1,$2,$3,$4,$5,'PENDING',$6,$7,$8,$9,true)
     returning id, order_no, mobile, company, amount_inr, payment_method, status,
               transaction_id, customer_email, pi_uid, created_at, updated_at, completed_at, is_new,
               pi_payment_id, pi_txid, notify_email_sent, notify_whatsapp_sent, notify_error,
               (screenshot is not null) as has_screenshot, screenshot_filename`,
    [
      id,
      mobile,
      company,
      amountInr,
      paymentMethod,
      String(input.piPaymentId || "").slice(0, 120),
      String(input.piTxid || "").slice(0, 120),
      customerEmail,
      piUid,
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

  return {
    order: mapRow(
      {
        ...rows[0],
        notify_email_sent: order.notifyEmailSent,
        notify_whatsapp_sent: order.notifyWhatsappSent,
        notify_error: order.notifyError,
      },
      { includeAdmin: false },
    ),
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
    `select id, order_no, mobile, company, amount_inr, payment_method, status,
            transaction_id, customer_email, created_at, updated_at, completed_at
     from recharge_orders where order_no = $1 limit 1`,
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
    `select id, order_no, mobile, company, amount_inr, payment_method, status,
            transaction_id, customer_email, created_at, updated_at, completed_at, is_new,
            pi_payment_id, pi_txid, notify_email_sent, notify_whatsapp_sent, notify_error,
            (screenshot is not null) as has_screenshot, screenshot_filename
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
  const b64 = String(input.screenshotBase64 || "").replace(/^data:[^;]+;base64,/i, "").trim();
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
     returning id, order_no, mobile, company, amount_inr, payment_method, status,
               transaction_id, customer_email, created_at, updated_at, completed_at, is_new,
               pi_payment_id, pi_txid, notify_email_sent, notify_whatsapp_sent, notify_error,
               (screenshot is not null) as has_screenshot, screenshot_filename`,
    [
      orderNo,
      status,
      transactionId,
      screenshotBuf,
      screenshotFilename,
      screenshotType,
    ],
  );
  const order = mapRow(rows[0], { includeAdmin: true });

  // Fail-soft status mail to admin + customer
  try {
    await notifyRechargeStatus(order);
  } catch {
    /* ignore */
  }

  return order;
}
