/**
 * Pay2All mobile recharge client (server-only).
 * Docs: https://pay2all.in/developers  · Base: https://pay2all.in/api/v1
 *
 * Env:
 *   PAY2ALL_API_TOKEN     — required to enable (Bearer or x-api-token)
 *   PAY2ALL_MODE          — UAT | LIVE for recharge (default LIVE)
 *   PAY2ALL_FLIGHT_MODE   — UAT | LIVE for flights (default UAT = test/sandbox)
 *   PAY2ALL_BASE_URL      — optional override (default https://pay2all.in/api/v1)
 *
 * Flights UAT + LIVE share the same base URL; mode is selected via body/query/X-Mode.
 */

/** Endpoint constants — from Pay2All developer reference. */
export const PAY2ALL_ENDPOINTS = {
  BASE: "https://pay2all.in/api/v1",
  RECHARGE: "/recharge",
  RECHARGE_STATUS: "/recharge/status",
  PROVIDERS: "/providers",
  LOOKUP: "/lookup",
  FLIGHTS_SEARCH: "/flights/search",
};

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
      // Docs: Bearer Authorization — or x-api-token (same key).
      Authorization: `Bearer ${token}`,
      "x-api-token": token,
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
    err.pay2all = data;
    throw err;
  }
  return data;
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
 * Map Pay2All envelope → our order fields.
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
