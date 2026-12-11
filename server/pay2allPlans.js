/**
 * Pay2All Plan Lookup client (server-only) — Testnet 02.
 * Docs: https://pay2all.in/developers (Plan Lookup)
 *   GET https://pay2all.in/api/v1/plans?provider_id=…&circle_id=…
 *   GET https://pay2all.in/api/v1/plans/circles
 * Read-only; no wallet debit. Never logs or returns the API token / balance.
 *
 * Env:
 *   PAY2ALL_API_TOKEN            — required for Plan Lookup
 *   PAY2ALL_MODE                 — UAT | LIVE (default UAT on Testnet)
 *   PAY2ALL_BASE_URL             — optional override
 *   PAY2ALL_ALLOW_LIVE_RECHARGE  — must be "true"/"1" before any LIVE
 *                                  wallet-debit call (POST /recharge) is allowed.
 *                                  Shared Mainnet tokens stay safe on Testnet.
 */

const BASE = "https://pay2all.in/api/v1";

/** Paths that can debit the Pay2All e-wallet in LIVE mode. */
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

/** Default UAT on Testnet so accidental LIVE debit needs an explicit flag. */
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
 * PAY2ALL_ALLOW_LIVE_RECHARGE. Testnet admin completion does not call this today;
 * this exists so a shared token cannot silently debit if submit is ever wired.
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

/** GET /plans — live recharge plans (read-only). Mobile needs circle_id; DTH does not. */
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
  const envelope = await pay2allRequest("/plans", {
    method: "GET",
    query,
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizePay2allPlansEnvelope(envelope);
}

/** GET /plans/circles */
export async function pay2allFetchCircles({ mode } = {}, { fetchImpl } = {}) {
  const envelope = await pay2allRequest("/plans/circles", {
    method: "GET",
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizePay2allCirclesEnvelope(envelope);
}

/** Public-safe plans payload — never include wallet/secrets. */
export function sanitizePay2allPlansEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = String(envelope?.message || "").slice(0, 240);
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const plansIn = Array.isArray(raw.plans) ? raw.plans : [];
  const plans = plansIn
    .map((p, i) => {
      const amount = Number(p?.amount ?? p?.rs);
      if (!Number.isFinite(amount) || amount <= 0) return null;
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
