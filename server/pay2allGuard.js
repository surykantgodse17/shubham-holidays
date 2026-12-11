/**
 * Pay2All wallet-debit safety for Testnet 02 (server-only).
 *
 * Plan Lookup is Mainnet-only — this environment does not call /plans.
 * Admin "Mark As Successful" is manual and does not call Pay2All.
 * This guard exists so a shared Mainnet token cannot LIVE-debit if
 * /recharge is ever wired here without an explicit opt-in.
 *
 * Env:
 *   PAY2ALL_API_TOKEN             — optional; unused unless submit is called
 *   PAY2ALL_MODE                  — UAT | LIVE (default UAT on Testnet)
 *   PAY2ALL_BASE_URL              — optional override
 *   PAY2ALL_ALLOW_LIVE_RECHARGE   — must be "true"/"1" before LIVE wallet debit
 */

const BASE = "https://pay2all.in/api/v1";
const WALLET_DEBIT_PATH_RE = /^\/(recharge|gift-cards\/purchase)(\/|$)/i;

export function pay2allConfigured() {
  return Boolean(String(process.env.PAY2ALL_API_TOKEN || "").trim());
}

/** Explicit opt-in for real wallet debit (Testnet default: off). */
export function pay2allLiveWalletDebitAllowed() {
  const v = String(process.env.PAY2ALL_ALLOW_LIVE_RECHARGE || "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

/** Default UAT on Testnet. */
export function pay2allMode() {
  const m = String(process.env.PAY2ALL_MODE || "UAT").trim().toUpperCase();
  return m === "LIVE" ? "LIVE" : "UAT";
}

/**
 * Mode for wallet-debit APIs. LIVE only when PAY2ALL_ALLOW_LIVE_RECHARGE is set;
 * otherwise forces UAT (mock, no wallet debit per Pay2All docs).
 */
export function resolvePay2allRechargeMode(requested) {
  const want = String(requested || pay2allMode()).trim().toUpperCase() === "LIVE" ? "LIVE" : "UAT";
  if (want === "LIVE" && !pay2allLiveWalletDebitAllowed()) {
    return "UAT";
  }
  return want;
}

function pay2allBaseUrl() {
  return String(process.env.PAY2ALL_BASE_URL || BASE)
    .trim()
    .replace(/\/$/, "");
}

function assertNoUnauthorizedWalletDebit(path, method, mode) {
  const p = String(path || "");
  const normalized = p.startsWith("/") ? p : `/${p}`;
  const isDebit =
    String(method || "GET").toUpperCase() === "POST" && WALLET_DEBIT_PATH_RE.test(normalized);
  if (!isDebit) return;
  const xMode = String(mode || "UAT").trim().toUpperCase() === "LIVE" ? "LIVE" : "UAT";
  if (xMode === "LIVE" && !pay2allLiveWalletDebitAllowed()) {
    const err = new Error(
      "LIVE Pay2All wallet debit is blocked on this environment. Set PAY2ALL_ALLOW_LIVE_RECHARGE=true only if intentional.",
    );
    err.status = 403;
    throw err;
  }
}

async function pay2allRequest(path, { method = "GET", body, query, mode, fetchImpl } = {}) {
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
  assertNoUnauthorizedWalletDebit(path, method, xMode);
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
    err.status = res.status === 403 || res.status === 401 ? res.status : 502;
    err.httpStatus = res.status;
    err.pay2all = data;
    throw err;
  }
  return data;
}

/**
 * POST /recharge — guarded. Defaults to UAT (no wallet debit). LIVE requires
 * PAY2ALL_ALLOW_LIVE_RECHARGE. Not used by Testnet admin today.
 */
export async function pay2allSubmitRecharge(
  { clientId, providerId, number, amount, mode, serviceType, customerMobile },
  { fetchImpl } = {},
) {
  const type =
    String(serviceType || "")
      .trim()
      .toLowerCase() === "dth"
      ? "DTH"
      : "MOBILE";
  const digits = String(number || "").replace(/\D/g, "");
  const resolvedMode = resolvePay2allRechargeMode(mode);
  const body = {
    client_id: String(clientId).slice(0, 64),
    provider_id: Number(providerId),
    number: type === "DTH" ? digits.slice(0, 16) : digits.slice(0, 15),
    amount: Number(amount),
    type,
    mode: resolvedMode,
  };
  const contact = String(customerMobile || "").replace(/\D/g, "").slice(0, 15);
  if (type === "DTH" && contact) body.customer_mobile = contact;
  return pay2allRequest("/recharge", {
    method: "POST",
    body,
    mode: resolvedMode,
    fetchImpl,
  });
}
