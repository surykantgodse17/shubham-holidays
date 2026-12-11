/**
 * Mobile recharge orders — PENDING until admin verifies Pi payment.
 * With PAY2ALL_API_TOKEN: admin "Approve & Recharge" → Pay2All once (idempotent client_id).
 * Without token: manual SUCCESSFUL / FAILED (unchanged).
 * Pay2All failure → status FAILED + refund_pending flag (no auto retry).
 */

import crypto from "node:crypto";
import { sql } from "./db.js";
import { requireFlightTicketAdmin } from "./flightTickets.js";
import {
  notifyNewRechargeOrder,
  notifyRechargeStatus,
  rechargeNotifyEnvStatus,
} from "./rechargeNotify.js";
import {
  mapPay2allResult,
  pay2allCheckStatus,
  pay2allClientIdForOrder,
  pay2allConfigured,
  pay2allFetchBalance,
  pay2allMode,
  pay2allSubmitRecharge,
  providerIdForCompany,
} from "./pay2all.js";

export const RECHARGE_SCREENSHOT_MAX_BYTES = 1_800_000;

const MOBILE_RE = /^[6-9]\d{9}$/;
const DTH_SUBSCRIBER_RE = /^\d{6,16}$/;
const AMOUNT_MIN = 10;
const AMOUNT_MAX_MOBILE = 10000;
const AMOUNT_MAX_DTH = 50000;
const MOBILE_COMPANIES = new Set(["Airtel", "Jio", "Vi (Vodafone)", "BSNL"]);
const DTH_COMPANIES = new Set([
  "Tata Play",
  "Airtel Digital TV",
  "Dish TV",
  "d2h",
  "Sun Direct",
]);
const CIRCLE_MAX = 80;

export { requireFlightTicketAdmin as requireRechargeAdmin };

function newId() {
  return `ro-${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
}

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
    /** Alias for DTH subscriber / VC id (stored in mobile column). */
    subscriberId: serviceType === "dth" ? row.mobile : "",
    company: row.company,
    circle: row.circle || "",
    serviceType,
    customerMobile: row.customer_mobile || "",
    amountInr: Number(row.amount_inr) || 0,
    paymentMethod: row.payment_method,
    status: row.status,
    refundPending: Boolean(row.refund_pending),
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
    pay2allClientId: row.pay2all_client_id || "",
    pay2allTxnId: row.pay2all_txn_id || "",
    pay2allOrderId: row.pay2all_order_id || "",
    pay2allUtr: row.pay2all_utr || "",
    pay2allProviderId: row.pay2all_provider_id ?? null,
    pay2allLastStatusId: row.pay2all_last_status_id ?? null,
    pay2allLastMessage: row.pay2all_last_message || "",
    pay2allSubmittedAt: row.pay2all_submitted_at || null,
    refundMarkedAt: row.refund_marked_at || null,
  };
}

const ADMIN_SELECT = `id, order_no, mobile, company, circle, amount_inr, payment_method, status,
            refund_pending, transaction_id, customer_email, created_at, updated_at, completed_at, is_new,
            pi_payment_id, pi_txid, notify_email_sent, notify_whatsapp_sent, notify_error,
            (screenshot is not null) as has_screenshot, screenshot_filename,
            pay2all_client_id, pay2all_txn_id, pay2all_order_id, pay2all_utr,
            pay2all_provider_id, pay2all_last_status_id, pay2all_last_message,
            pay2all_submitted_at, refund_marked_at,
            coalesce(service_type, 'mobile') as service_type,
            coalesce(customer_mobile, '') as customer_mobile`;

export async function createRechargeOrder(input) {
  const serviceType =
    String(input.serviceType || input.type || "mobile")
      .trim()
      .toLowerCase() === "dth"
      ? "dth"
      : "mobile";

  const company = String(input.company || "").trim();
  let accountId = "";
  let circle = "";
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
      const err = new Error("Choose Jio, Airtel, Vi, or BSNL.");
      err.status = 400;
      throw err;
    }
    circle = String(input.circle || "")
      .trim()
      .slice(0, CIRCLE_MAX);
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

  const id = newId();
  const rows = await sql(
    `insert into recharge_orders (
       id, mobile, company, circle, amount_inr, payment_method, status,
       pi_payment_id, pi_txid, customer_email, is_new, service_type, customer_mobile
     ) values ($1,$2,$3,$4,$5,$6,'PENDING',$7,$8,$9,true,$10,$11)
     returning ${ADMIN_SELECT}`,
    [
      id,
      accountId,
      company,
      circle,
      amountInr,
      paymentMethod,
      String(input.piPaymentId || "").slice(0, 120),
      String(input.piTxid || "").slice(0, 120),
      customerEmail,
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

  return {
    order: mapRow(
      (
        await sql(`select ${ADMIN_SELECT} from recharge_orders where id = $1`, [id])
      )[0],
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
    `select id, order_no, mobile, company, circle, amount_inr, payment_method, status,
            refund_pending, transaction_id, customer_email, created_at, updated_at, completed_at,
            coalesce(service_type, 'mobile') as service_type,
            coalesce(customer_mobile, '') as customer_mobile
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
    `select ${ADMIN_SELECT}
     from recharge_orders
     order by created_at desc
     limit 200`,
  );
  return {
    orders: rows.map((r) => mapRow(r, { includeAdmin: true })),
    notifyEnv: rechargeNotifyEnvStatus(),
    pay2allConfigured: pay2allConfigured(),
    pay2allMode: pay2allConfigured() ? pay2allMode() : "",
  };
}

/**
 * Admin Wallet dashboard — balance (Pay2All), local recharge totals, ledger.
 * Never returns the API token. Commission is not exposed by Pay2All balance/recharge docs.
 */
export async function getAdminWalletDashboard({ fetchImpl } = {}) {
  const configured = pay2allConfigured();
  let balance = {
    ok: false,
    available: false,
    message: configured
      ? "Wallet balance unavailable."
      : "PAY2ALL_API_TOKEN is not configured.",
    organization: "",
    balance: null,
    currency: "INR",
  };
  if (configured) {
    try {
      const bal = await pay2allFetchBalance({}, { fetchImpl });
      balance = {
        ok: Boolean(bal.ok),
        available: Boolean(bal.ok),
        message: bal.message,
        organization: bal.organization || "",
        balance: bal.balance,
        currency: bal.currency || "INR",
      };
    } catch (err) {
      balance = {
        ok: false,
        available: false,
        message: err instanceof Error ? err.message.slice(0, 200) : "Wallet balance unavailable.",
        organization: "",
        balance: null,
        currency: "INR",
      };
    }
  }

  const totalsRows = await sql(
    `select
       coalesce(service_type, 'mobile') as service_type,
       status,
       count(*)::int as order_count,
       coalesce(sum(amount_inr), 0)::float8 as amount_inr
     from recharge_orders
     group by 1, 2
     order by 1, 2`,
  );

  const byService = { mobile: {}, dth: {}, all: { count: 0, amountInr: 0 } };
  const byStatus = {};
  for (const row of totalsRows) {
    const service =
      String(row.service_type || "mobile").toLowerCase() === "dth" ? "dth" : "mobile";
    const status = String(row.status || "UNKNOWN").toUpperCase();
    const count = Number(row.order_count) || 0;
    const amountInr = Number(row.amount_inr) || 0;
    if (!byService[service][status]) {
      byService[service][status] = { count: 0, amountInr: 0 };
    }
    byService[service][status].count += count;
    byService[service][status].amountInr += amountInr;
    if (!byStatus[status]) byStatus[status] = { count: 0, amountInr: 0 };
    byStatus[status].count += count;
    byStatus[status].amountInr += amountInr;
    byService.all.count += count;
    byService.all.amountInr += amountInr;
  }

  const historyRows = await sql(
    `select ${ADMIN_SELECT}
     from recharge_orders
     where coalesce(pay2all_client_id, '') <> ''
        or status in ('SUCCESSFUL', 'FAILED', 'PROVIDER_PENDING', 'REFUNDED', 'PENDING')
     order by coalesce(pay2all_submitted_at, created_at) desc
     limit 100`,
  );

  const history = historyRows.map((r) => {
    const o = mapRow(r, { includeAdmin: true });
    return {
      orderNo: o.orderNo,
      serviceType: o.serviceType,
      company: o.company,
      account: o.mobile,
      amountInr: o.amountInr,
      status: o.status,
      paymentMethod: o.paymentMethod,
      pay2allClientId: o.pay2allClientId || "",
      pay2allTxnId: o.pay2allTxnId || o.pay2allUtr || o.transactionId || "",
      pay2allSubmittedAt: o.pay2allSubmittedAt || null,
      createdAt: o.createdAt,
      completedAt: o.completedAt || null,
      // Debit from our wallet only when Pay2All was submitted (client_id set)
      debitRecorded: Boolean(o.pay2allClientId),
    };
  });

  return {
    pay2allConfigured: configured,
    pay2allMode: configured ? pay2allMode() : "",
    balance,
    commission: {
      available: false,
      message:
        "Pay2All docs expose wallet_balance on recharge responses but no commission field on GET /balance or POST /recharge. Commission is not available via API here; check the Pay2All dashboard.",
      amountInr: null,
    },
    totals: {
      all: byService.all,
      byStatus,
      byService: {
        mobile: byService.mobile,
        dth: byService.dth,
      },
    },
    historySource: "local",
    historyNote:
      "Pay2All has no public wallet statement/ledger endpoint in the developer docs. Showing our recharge order debit history (Pay2All client_id / status).",
    history,
  };
}

async function loadOrderByNo(orderNo) {
  const rows = await sql(`select ${ADMIN_SELECT} from recharge_orders where order_no = $1 limit 1`, [
    orderNo,
  ]);
  if (!rows[0]) {
    const err = new Error("Order not found.");
    err.status = 404;
    throw err;
  }
  return rows[0];
}

async function applyPay2allMapped(orderNo, mapped) {
  const terminal = mapped.ourStatus === "SUCCESSFUL" || mapped.ourStatus === "FAILED";
  const rows = await sql(
    `update recharge_orders
     set status = $2,
         refund_pending = case when $3 then true else refund_pending end,
         transaction_id = case when $4 = '' then transaction_id else $4 end,
         pay2all_txn_id = case when $5 = '' then pay2all_txn_id else $5 end,
         pay2all_order_id = case when $6 = '' then pay2all_order_id else $6 end,
         pay2all_utr = case when $7 = '' then pay2all_utr else $7 end,
         pay2all_last_status_id = $8,
         pay2all_last_message = $9,
         is_new = false,
         updated_at = now(),
         completed_at = case when $10 then coalesce(completed_at, now()) else completed_at end
     where order_no = $1
     returning ${ADMIN_SELECT}`,
    [
      orderNo,
      mapped.ourStatus,
      Boolean(mapped.refundPending),
      mapped.transactionId || "",
      mapped.txnId || "",
      mapped.orderId || "",
      mapped.utr || "",
      mapped.statusId || null,
      mapped.message || "",
      terminal,
    ],
  );
  const order = mapRow(rows[0], { includeAdmin: true });
  if (terminal) {
    try {
      await notifyRechargeStatus(order);
    } catch {
      /* ignore */
    }
  }
  return order;
}

/**
 * Submit to Pay2All once per order (idempotent client_id = SH-RC-{orderNo}).
 * Never called before admin approve. Safe to call again — skips terminal; Pay2All
 * also keys on client_id.
 */
export async function submitPay2allForOrder(orderNo, { fetchImpl } = {}) {
  if (!pay2allConfigured()) {
    const err = new Error("Pay2All is not configured (missing PAY2ALL_API_TOKEN).");
    err.status = 503;
    throw err;
  }
  const row = await loadOrderByNo(orderNo);
  if (row.status === "SUCCESSFUL" || row.status === "REFUNDED") {
    return mapRow(row, { includeAdmin: true });
  }
  // Already failed after a Pay2All attempt — do not submit again
  if (row.status === "FAILED" && row.pay2all_client_id) {
    return mapRow(row, { includeAdmin: true });
  }
  if (row.status === "PROVIDER_PENDING" && row.pay2all_client_id) {
    return checkPay2allStatusForOrder(orderNo, { fetchImpl });
  }

  const providerId = providerIdForCompany(row.company);
  if (!providerId) {
    const err = new Error(`No Pay2All provider_id mapped for ${row.company}.`);
    err.status = 400;
    throw err;
  }

  const clientId = row.pay2all_client_id || pay2allClientIdForOrder(row.order_no);

  // Claim submit slot once — prevents double-click parallel submits before client_id is stored.
  if (!row.pay2all_client_id) {
    await sql(
      `update recharge_orders
       set pay2all_client_id = $2,
           pay2all_provider_id = $3,
           pay2all_submitted_at = coalesce(pay2all_submitted_at, now()),
           updated_at = now()
       where order_no = $1
         and (pay2all_client_id is null or pay2all_client_id = '')
         and status in ('PENDING', 'PROVIDER_PENDING')
       returning order_no`,
      [orderNo, clientId, providerId],
    );
  }

  const fresh = await loadOrderByNo(orderNo);
  if (fresh.status === "SUCCESSFUL" || fresh.status === "REFUNDED") {
    return mapRow(fresh, { includeAdmin: true });
  }
  if (fresh.status === "FAILED" && fresh.pay2all_client_id) {
    return mapRow(fresh, { includeAdmin: true });
  }
  const useClientId = fresh.pay2all_client_id || clientId;

  let envelope;
  try {
    envelope = await pay2allSubmitRecharge(
      {
        clientId: useClientId,
        providerId,
        number: fresh.mobile,
        amount: Number(fresh.amount_inr),
        serviceType: fresh.service_type || "mobile",
        customerMobile: fresh.customer_mobile || "",
      },
      { fetchImpl },
    );
  } catch (err) {
    await sql(
      `update recharge_orders
       set status = 'FAILED',
           refund_pending = true,
           pay2all_last_message = $2,
           is_new = false,
           updated_at = now(),
           completed_at = coalesce(completed_at, now())
       where order_no = $1`,
      [orderNo, (err instanceof Error ? err.message : String(err)).slice(0, 400)],
    );
    const failed = mapRow(await loadOrderByNo(orderNo), { includeAdmin: true });
    try {
      await notifyRechargeStatus(failed);
    } catch {
      /* ignore */
    }
    throw err;
  }

  const mapped = mapPay2allResult(envelope);
  return applyPay2allMapped(orderNo, mapped);
}

export async function checkPay2allStatusForOrder(orderNo, { fetchImpl } = {}) {
  if (!pay2allConfigured()) {
    const err = new Error("Pay2All is not configured (missing PAY2ALL_API_TOKEN).");
    err.status = 503;
    throw err;
  }
  const row = await loadOrderByNo(orderNo);
  const clientId = row.pay2all_client_id || pay2allClientIdForOrder(row.order_no);
  if (!row.pay2all_client_id) {
    await sql(
      `update recharge_orders set pay2all_client_id = $2, updated_at = now() where order_no = $1`,
      [orderNo, clientId],
    );
  }
  const envelope = await pay2allCheckStatus(
    { clientId, txnId: row.pay2all_txn_id || undefined },
    { fetchImpl },
  );
  const mapped = mapPay2allResult(envelope);
  return applyPay2allMapped(orderNo, mapped);
}

export async function markRechargeRefunded(orderNo) {
  const row = await loadOrderByNo(orderNo);
  const canMark =
    row.status === "FAILED" ||
    row.status === "REFUND_PENDING" ||
    Boolean(row.refund_pending);
  if (!canMark || row.status === "REFUNDED" || row.status === "SUCCESSFUL") {
    if (row.status === "REFUNDED") return mapRow(row, { includeAdmin: true });
    const err = new Error(`Order status ${row.status} cannot be marked refunded.`);
    err.status = 409;
    throw err;
  }
  const rows = await sql(
    `update recharge_orders
     set status = 'REFUNDED',
         refund_pending = false,
         refund_marked_at = now(),
         is_new = false,
         updated_at = now(),
         completed_at = coalesce(completed_at, now())
     where order_no = $1
     returning ${ADMIN_SELECT}`,
    [orderNo],
  );
  const order = mapRow(rows[0], { includeAdmin: true });
  try {
    await notifyRechargeStatus(order);
  } catch {
    /* ignore */
  }
  return order;
}

/**
 * Admin complete / Pay2All actions.
 * - Manual (no token): status SUCCESSFUL | FAILED (existing)
 * - With token + approve: action submit-pay2all or status SUCCESSFUL → Pay2All submit
 * - action check-status | mark-refunded
 */
export async function completeRechargeOrderAdmin(input, { fetchImpl } = {}) {
  const orderNo = Number(input.orderNo);
  if (!Number.isInteger(orderNo) || orderNo < 1001) {
    const err = new Error("Invalid Order No.");
    err.status = 400;
    throw err;
  }

  const action = String(input.action || "").trim().toLowerCase();
  if (action === "check-status") {
    return checkPay2allStatusForOrder(orderNo, { fetchImpl });
  }
  if (action === "mark-refunded") {
    return markRechargeRefunded(orderNo);
  }
  if (action === "submit-pay2all") {
    return submitPay2allForOrder(orderNo, { fetchImpl });
  }

  const status = String(input.status || "").toUpperCase();

  // With Pay2All: "SUCCESSFUL" / APPROVE from admin means "Pi verified — submit to provider"
  if (pay2allConfigured() && (status === "SUCCESSFUL" || status === "APPROVE")) {
    const row = await loadOrderByNo(orderNo);
    if (row.status !== "PENDING" && row.status !== "PROVIDER_PENDING") {
      if (row.status === "SUCCESSFUL" || row.status === "REFUNDED") {
        return mapRow(row, { includeAdmin: true });
      }
      if (row.status === "FAILED" && row.pay2all_client_id) {
        const err = new Error("Order already FAILED after Pay2All. Mark refunded after refunding Pi.");
        err.status = 409;
        throw err;
      }
    }
    await maybeStoreScreenshot(orderNo, input);
    return submitPay2allForOrder(orderNo, { fetchImpl });
  }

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

  let screenshotBuf = null;
  let screenshotFilename = "";
  let screenshotType = "";
  const parsed = parseScreenshot(input);
  if (parsed) {
    screenshotBuf = parsed.buf;
    screenshotFilename = parsed.filename;
    screenshotType = parsed.type;
  }

  const rows = await sql(
    `update recharge_orders
     set status = $2,
         refund_pending = case when $2 = 'FAILED' then true else refund_pending end,
         transaction_id = $3,
         screenshot = coalesce($4, screenshot),
         screenshot_filename = case when $4 is null then screenshot_filename else $5 end,
         screenshot_content_type = case when $4 is null then screenshot_content_type else $6 end,
         is_new = false,
         updated_at = now(),
         completed_at = now()
     where order_no = $1
     returning ${ADMIN_SELECT}`,
    [orderNo, status, transactionId, screenshotBuf, screenshotFilename, screenshotType],
  );
  const order = mapRow(rows[0], { includeAdmin: true });

  try {
    await notifyRechargeStatus(order);
  } catch {
    /* ignore */
  }

  return order;
}

function parseScreenshot(input) {
  const b64 = String(input.screenshotBase64 || "").replace(/^data:[^;]+;base64,/i, "").trim();
  if (!b64) return null;
  let buf;
  try {
    buf = Buffer.from(b64, "base64");
  } catch {
    const err = new Error("Invalid screenshot encoding.");
    err.status = 400;
    throw err;
  }
  if (!buf.length || buf.length > RECHARGE_SCREENSHOT_MAX_BYTES) {
    const err = new Error(
      `Screenshot must be between 1 byte and ${Math.floor(RECHARGE_SCREENSHOT_MAX_BYTES / 1024)} KB.`,
    );
    err.status = 413;
    throw err;
  }
  return {
    buf,
    filename: String(input.screenshotFilename || "screenshot.jpg")
      .replace(/[^\w.\-()+ ]+/g, "_")
      .slice(0, 120),
    type: String(input.screenshotContentType || "image/jpeg").slice(0, 80),
  };
}

async function maybeStoreScreenshot(orderNo, input) {
  const parsed = parseScreenshot(input);
  if (!parsed) return;
  await sql(
    `update recharge_orders
     set screenshot = $2,
         screenshot_filename = $3,
         screenshot_content_type = $4,
         updated_at = now()
     where order_no = $1`,
    [orderNo, parsed.buf, parsed.filename, parsed.type],
  );
}
