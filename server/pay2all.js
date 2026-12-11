/**
 * Pay2All mobile recharge client (server-only).
 * Docs: https://pay2all.in/developers  · Base: https://pay2all.in/api/v1
 *
 * Env:
 *   PAY2ALL_API_TOKEN  — required to enable (Bearer)
 *   PAY2ALL_MODE       — UAT | LIVE (default LIVE)
 *   PAY2ALL_BASE_URL   — optional override
 */

/** Endpoint constants — from Pay2All developer reference. */
export const PAY2ALL_ENDPOINTS = {
  BASE: "https://pay2all.in/api/v1",
  BALANCE: "/balance",
  RECHARGE: "/recharge",
  RECHARGE_STATUS: "/recharge/status",
  PROVIDERS: "/providers",
  LOOKUP: "/lookup",
  PLANS: "/plans",
  PLANS_CIRCLES: "/plans/circles",
  FLIGHTS_SEARCH: "/flights/search",
};

/** Keys that must never leave the server toward customer-facing responses. */
const WALLET_SECRET_KEYS = new Set([
  "wallet_balance",
  "walletBalance",
  "balance",
  "available_balance",
  "availableBalance",
  "organization_balance",
]);

/**
 * Deep-clone JSON and strip wallet/balance fields (and API tokens if present).
 * Used on error payloads attached to Error.pay2all so they cannot leak via logs→UI.
 */
export function stripPay2allWalletSecrets(value, depth = 0) {
  if (value == null || depth > 8) return value;
  if (Array.isArray(value)) {
    return value.map((v) => stripPay2allWalletSecrets(v, depth + 1));
  }
  if (typeof value !== "object") return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const key = String(k);
    if (
      WALLET_SECRET_KEYS.has(key) ||
      /^(api[_-]?token|access[_-]?token|authorization|bearer)$/i.test(key)
    ) {
      continue;
    }
    // Nested "data.balance" on /balance responses is intentional for admin-only fetch;
    // this strip is for accidental customer paths — callers should use whitelist mappers.
    if (key === "data" && v && typeof v === "object" && !Array.isArray(v)) {
      const nested = { ...v };
      for (const sk of WALLET_SECRET_KEYS) delete nested[sk];
      out[key] = stripPay2allWalletSecrets(nested, depth + 1);
      continue;
    }
    out[key] = stripPay2allWalletSecrets(v, depth + 1);
  }
  return out;
}

/** Public directory provider_id for prepaid mobile + DTH (docs /providers/public). */
export const PAY2ALL_PROVIDER_IDS = {
  Airtel: 1,
  Jio: 2,
  "Vi (Vodafone)": 3,
  BSNL: 4,
  "Tata Play": 5,
  "Airtel Digital TV": 6,
  "Dish TV": 7,
  d2h: 8,
  "Sun Direct": 9,
};

export function pay2allConfigured() {
  return Boolean(String(process.env.PAY2ALL_API_TOKEN || "").trim());
}

export function pay2allMode() {
  const m = String(process.env.PAY2ALL_MODE || "LIVE").trim().toUpperCase();
  return m === "UAT" ? "UAT" : "LIVE";
}

/** Flight search defaults to UAT (sandbox). Override with PAY2ALL_FLIGHT_MODE or PAY2ALL_MODE. */
export function pay2allFlightMode() {
  const m = String(
    process.env.PAY2ALL_FLIGHT_MODE || process.env.PAY2ALL_MODE || "UAT",
  )
    .trim()
    .toUpperCase();
  return m === "LIVE" ? "LIVE" : "UAT";
}

export function pay2allBaseUrl() {
  return String(process.env.PAY2ALL_BASE_URL || PAY2ALL_ENDPOINTS.BASE)
    .trim()
    .replace(/\/$/, "");
}

export function providerIdForCompany(company) {
  const name = String(company || "").trim();
  if (PAY2ALL_PROVIDER_IDS[name] != null) return PAY2ALL_PROVIDER_IDS[name];
  const lower = name.toLowerCase();
  if (lower.includes("tata")) return 5;
  if (lower.includes("dish")) return 7;
  if (lower === "d2h" || lower.includes("videocon") || lower.includes("d2h")) return 8;
  if (lower.includes("sun")) return 9;
  if (lower.includes("airtel") && (lower.includes("digital") || lower.includes("dth"))) return 6;
  if (lower.includes("jio")) return 2;
  if (lower.includes("airtel")) return 1;
  if (lower.includes("vi") || lower.includes("vodafone")) return 3;
  if (lower.includes("bsnl")) return 4;
  return null;
}

/** Recharge service type for Pay2All body. */
export function pay2allRechargeType(serviceType) {
  return String(serviceType || "").trim().toLowerCase() === "dth" ? "DTH" : "MOBILE";
}

/** Stable idempotent client_id for an order (≤64 chars). */
export function pay2allClientIdForOrder(orderNo) {
  return `SH-RC-${Number(orderNo)}`.slice(0, 64);
}

/**
 * @param {typeof fetch} [fetchImpl] — inject for unit tests
 */
export async function pay2allRequest(path, { method = "GET", body, query, mode, fetchImpl } = {}) {
  const token = String(process.env.PAY2ALL_API_TOKEN || "").trim();
  if (!token) {
    const err = new Error("PAY2ALL_API_TOKEN is not configured.");
    err.status = 503;
    throw err;
  }
  const url = new URL(`${pay2allBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`);
  if (query && typeof query === "object") {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }
  const xMode = String(mode || pay2allMode()).trim().toUpperCase() === "UAT" ? "UAT" : "LIVE";
  const doFetch = fetchImpl || fetch;
  const res = await doFetch(url.toString(), {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      "X-Mode": xMode,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text.slice(0, 300) };
  }
  if (!res.ok && data.status_id == null) {
    const msg = String(data.message || text).slice(0, 200);
    const err = new Error(`Pay2All HTTP ${res.status}: ${msg}`);
    // Preserve HTTP status (e.g. 403 subscription required) for callers.
    err.status = res.status === 403 || res.status === 401 ? res.status : 502;
    err.httpStatus = res.status;
    err.pay2all = stripPay2allWalletSecrets(data);
    throw err;
  }
  return data;
}

/**
 * GET /balance — admin-only. Never call from customer routes.
 * Docs: https://pay2all.in/developers (Wallet balance)
 * Returns only organization / balance / currency — no token.
 */
export async function pay2allFetchBalance({ mode } = {}, { fetchImpl } = {}) {
  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BALANCE, {
    method: "GET",
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizePay2allBalanceEnvelope(envelope);
}

/** Public-safe admin balance payload (still admin-gated by the route). */
export function sanitizePay2allBalanceEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = String(envelope?.message || "").slice(0, 240);
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const balance = Number(raw.balance);
  const ok = statusId === 1 && Number.isFinite(balance);
  return {
    ok,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: ok
      ? message || "Wallet balance fetched successfully."
      : message || "Wallet balance unavailable.",
    organization: String(raw.organization || "").slice(0, 120),
    balance: ok ? balance : null,
    currency: String(raw.currency || "INR").slice(0, 8) || "INR",
  };
}

/**
 * POST /recharge — idempotent on client_id.
 * status_id: 1 success, 2 failed, 3 pending
 */
export async function pay2allSubmitRecharge(
  { clientId, providerId, number, amount, mode, serviceType, customerMobile },
  { fetchImpl } = {},
) {
  const type = pay2allRechargeType(serviceType);
  const digits = String(number || "").replace(/\D/g, "");
  const body = {
    client_id: String(clientId).slice(0, 64),
    provider_id: Number(providerId),
    number: type === "DTH" ? digits.slice(0, 16) : digits.slice(0, 15),
    amount: Number(amount),
    type,
    mode: mode || pay2allMode(),
  };
  const contact = String(customerMobile || "").replace(/\D/g, "").slice(0, 15);
  if (type === "DTH" && contact) {
    body.customer_mobile = contact;
  }
  return pay2allRequest(PAY2ALL_ENDPOINTS.RECHARGE, {
    method: "POST",
    body,
    mode: body.mode,
    fetchImpl,
  });
}

/** GET /recharge/status?client_id=… */
export async function pay2allCheckStatus({ clientId, txnId, mode }, { fetchImpl } = {}) {
  const query = {
    mode: mode || pay2allMode(),
  };
  if (clientId) query.client_id = String(clientId);
  if (txnId) query.txn_id = String(txnId);
  return pay2allRequest(PAY2ALL_ENDPOINTS.RECHARGE_STATUS, {
    method: "GET",
    query,
    fetchImpl,
  });
}

/**
 * GET /plans — live recharge plans (read-only; no wallet debit).
 * Docs: https://pay2all.in/developers (Plan Lookup)
 * Mobile needs provider_id + circle_id; DTH needs provider_id only.
 * Never returns wallet balance or the API token.
 */
export async function pay2allFetchPlans(
  { providerId, circleId, planType, mode },
  { fetchImpl } = {},
) {
  const pid = Number(providerId);
  if (!Number.isFinite(pid) || pid <= 0) {
    const err = new Error("provider_id is required.");
    err.status = 400;
    throw err;
  }
  const query = { provider_id: pid };
  const cid = circleId != null && circleId !== "" ? Number(circleId) : null;
  if (Number.isFinite(cid) && cid > 0) query.circle_id = cid;
  if (planType != null && planType !== "") {
    const pt = Number(planType);
    if (Number.isFinite(pt)) query.plan_type = pt;
  }
  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.PLANS, {
    method: "GET",
    query,
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizePay2allPlansEnvelope(envelope);
}

/** GET /plans/circles — telecom circles for mobile plan lookup. */
export async function pay2allFetchCircles({ mode } = {}, { fetchImpl } = {}) {
  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.PLANS_CIRCLES, {
    method: "GET",
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizePay2allCirclesEnvelope(envelope);
}

/** Public-safe plans payload — strip anything that could leak wallet/secrets. */
export function sanitizePay2allPlansEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = String(envelope?.message || "").slice(0, 240);
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const plansIn = Array.isArray(raw.plans) ? raw.plans : [];
  const plans = plansIn
    .map((p, i) => {
      const amount = Number(p?.amount ?? p?.rs);
      if (!Number.isFinite(amount) || amount <= 0) return null;
      // Keep paise for DTH packs (e.g. 3.54); integers stay whole rupees.
      const normalized = Number.isInteger(amount)
        ? amount
        : Math.round(amount * 100) / 100;
      const category = String(p?.category || "Other").slice(0, 80) || "Other";
      return {
        id: String(p?.plan_id || `plan-${category}-${normalized}-${i}`).slice(0, 80),
        amount: normalized,
        validity: String(p?.validity || "").slice(0, 80),
        description: String(p?.description || p?.desc || "").slice(0, 280),
        data: p?.data != null ? String(p.data).slice(0, 120) : "",
        category,
      };
    })
    .filter(Boolean)
    .slice(0, 200);

  let categories = Array.isArray(raw.categories)
    ? raw.categories.map((c) => String(c).slice(0, 80)).filter(Boolean)
    : Array.isArray(raw.groups)
      ? raw.groups.map((c) => String(c).slice(0, 80)).filter(Boolean)
      : [];
  if (!categories.length) {
    const seen = new Set();
    for (const p of plans) {
      if (!seen.has(p.category)) {
        seen.add(p.category);
        categories.push(p.category);
      }
    }
  }

  const ok = statusId === 1 && plans.length > 0;
  return {
    ok,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: ok ? message || `${plans.length} plan(s) found.` : message || "Plans unavailable.",
    providerId: Number(raw.provider_id) || null,
    providerName: String(raw.provider_name || "").slice(0, 80),
    type: String(raw.type || "").slice(0, 20).toLowerCase() || null,
    circleId: raw.circle_id != null ? Number(raw.circle_id) : null,
    circleName: raw.circle_name != null ? String(raw.circle_name).slice(0, 80) : null,
    categories,
    plans,
    count: plans.length,
  };
}

export function sanitizePay2allCirclesEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = String(envelope?.message || "").slice(0, 240);
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const circlesIn = Array.isArray(raw.circles) ? raw.circles : [];
  const circles = circlesIn
    .map((c) => {
      const id = Number(c?.circle_id ?? c?.id);
      const name = String(c?.name || c?.circle_name || "").trim().slice(0, 80);
      if (!Number.isFinite(id) || id <= 0 || !name) return null;
      return { circleId: id, name };
    })
    .filter(Boolean)
    .slice(0, 64);
  return {
    ok: statusId === 1 && circles.length > 0,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: message || (circles.length ? `${circles.length} circle(s).` : "Circles unavailable."),
    circles,
    count: circles.length,
  };
}

/**
 * Map Pay2All envelope → our order fields.
 * Intentionally omits wallet_balance / commission (customer + admin order payloads).
 * @returns {{ ourStatus: string, transactionId: string, txnId: string, orderId: string, utr: string, statusId: number, message: string, refunded: boolean }}
 */
export function mapPay2allResult(envelope) {
  const statusId = Number(envelope?.status_id);
  const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const message = String(envelope?.message || data.status || "").slice(0, 400);
  const txnId = String(data.txn_id || "").slice(0, 120);
  const orderId = String(data.order_id || "").slice(0, 120);
  const utr = String(data.utr || data.report_id || "").slice(0, 120);
  const transactionId = (utr || txnId || orderId).slice(0, 120);
  const refunded = Boolean(data.refunded);

  // SUCCESSFUL | FAILED (refund_pending flag) | PROVIDER_PENDING
  let ourStatus = "PROVIDER_PENDING";
  let refundPending = false;
  if (statusId === 1) ourStatus = "SUCCESSFUL";
  else if (statusId === 2) {
    ourStatus = "FAILED";
    refundPending = true;
  } else if (statusId === 3) ourStatus = "PROVIDER_PENDING";
  else {
    ourStatus = "FAILED";
    refundPending = true;
  }

  return {
    ourStatus,
    refundPending,
    transactionId,
    txnId,
    orderId,
    utr,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message,
    refunded: refunded || refundPending,
    // wallet_balance and commission are never mapped — keep off public/admin order JSON
  };
}

/** Build mock Pay2All responses for tests (UAT digit rules). */
export function mockPay2allFetchFactory() {
  const store = new Map();
  return async (url, init = {}) => {
    const u = new URL(String(url));
    const path = u.pathname.replace(/^.*\/api\/v1/, "") || u.pathname;
    const mode = u.searchParams.get("mode") || "UAT";
    if (path.endsWith("/recharge") && (init.method || "GET").toUpperCase() === "POST") {
      const body = JSON.parse(init.body || "{}");
      const clientId = String(body.client_id || "");
      if (store.has(clientId)) {
        return jsonResponse(store.get(clientId));
      }
      const last = String(body.number || "").slice(-1);
      let status_id = 1;
      if (last === "1") status_id = 2;
      else if (last === "2") status_id = 3;
      const payload =
        status_id === 1
          ? {
              status_id: 1,
              message: "Recharge successful (mock).",
              data: {
                txn_id: `MOCK-TXN-${clientId}`,
                client_id: clientId,
                order_id: `MOCK-ORD-${clientId}`,
                utr: `MOCKUTR${clientId.slice(-6)}`,
                report_id: `MOCK-RPT-${clientId}`,
                provider_id: body.provider_id,
                provider_name: "Mock",
                number: body.number,
                amount: body.amount,
                mode,
              },
            }
          : status_id === 3
            ? {
                status_id: 3,
                message: "Recharge pending (mock).",
                data: {
                  txn_id: `MOCK-TXN-${clientId}`,
                  client_id: clientId,
                  order_id: `MOCK-ORD-${clientId}`,
                  utr: null,
                  status: "PENDING",
                  refunded: false,
                  mode,
                },
              }
            : {
                status_id: 2,
                message: "Recharge failed (mock).",
                data: {
                  txn_id: `MOCK-TXN-${clientId}`,
                  client_id: clientId,
                  order_id: `MOCK-ORD-${clientId}`,
                  utr: null,
                  refunded: true,
                  mode,
                },
              };
      store.set(clientId, payload);
      return jsonResponse(payload);
    }
    if (path.includes("/recharge/status")) {
      const clientId = u.searchParams.get("client_id") || "";
      if (store.has(clientId)) return jsonResponse(store.get(clientId));
      if (clientId.includes("PENDING")) {
        return jsonResponse({
          status_id: 3,
          message: "Still pending (mock).",
          data: { client_id: clientId, status: "PENDING", refunded: false, mode },
        });
      }
      if (clientId.includes("FAIL")) {
        return jsonResponse({
          status_id: 2,
          message: "Failed (mock).",
          data: { client_id: clientId, refunded: true, mode },
        });
      }
      return jsonResponse({
        status_id: 1,
        message: "Success (mock status).",
        data: {
          client_id: clientId,
          txn_id: `MOCK-TXN-${clientId}`,
          utr: "MOCKUTRSTATUS",
          mode,
        },
      });
    }
    return jsonResponse({ status_id: 2, message: `Unknown mock path ${path}` }, 404);
  };
}

function jsonResponse(obj, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(obj);
    },
    async json() {
      return obj;
    },
  };
}
