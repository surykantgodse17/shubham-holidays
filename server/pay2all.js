/**
 * Pay2All mobile recharge client (server-only).
 * Docs: https://pay2all.in/developers  · Base: https://pay2all.in/api/v1
 *
 * Env:
 *   PAY2ALL_API_TOKEN  — required to enable (Bearer)
 *   PAY2ALL_MODE       — UAT | LIVE (default LIVE)
 *   PAY2ALL_BASE_URL   — optional override
 */

import { keepEducationFeesCatalogFields } from "./educationFeesBillers.js";
import { hideProviderBrand } from "./hideProviderBrand.js";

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
  BUSES_CITIES: "/buses/cities",
  BUSES_SEARCH: "/buses/search",
  BUSES_SEAT_LAYOUT: "/buses/seat-layout",
  BUSES_BOOK: "/buses/book",
  /** Read-only holiday package list. Do not call /holidays/packages/{id}/enquiry. */
  HOLIDAYS_PACKAGES: "/holidays/packages",
  BBPS_CATEGORIES: "/bbps/categories",
  BBPS_BILLERS: "/bbps/billers",
  BBPS_FETCH: "/bbps/fetch",
  BBPS_PAY: "/bbps/pay",
  BBPS_TRANSACTIONS: "/bbps/transactions",
};

/**
 * App menu categories (Bill Payment) + FASTag (Recharge).
 * Slugs match Pay2All `billerSlug` when possible; resolveCategorySlug remaps aliases.
 */
export const BILL_PAYMENT_CATEGORIES = [
  { slug: "broadband-postpaid", label: "Broadband Postpaid", aliases: ["broadband postpaid", "broadband"] },
  { slug: "gas", label: "Gas", aliases: ["piped natural gas", "piped gas", "gas"] },
  { slug: "electricity", label: "Electricity", aliases: ["electricity"] },
  { slug: "cable-tv", label: "Cable TV", aliases: ["cable tv", "cable"] },
  { slug: "landline-postpaid", label: "Landline Postpaid", aliases: ["landline postpaid", "landline"] },
  { slug: "mobile-postpaid", label: "Mobile Postpaid", aliases: ["mobile postpaid", "postpaid"] },
  { slug: "lpg-gas", label: "LPG Gas", aliases: ["lpg gas", "lpg cylinder", "lpg"] },
  { slug: "water", label: "Water", aliases: ["water"] },
  { slug: "loan-repayment", label: "Loan Repayment", aliases: ["loan repayment", "loan emi"] },
  { slug: "insurance", label: "Insurance", aliases: ["insurance"] },
  { slug: "credit-card", label: "Credit Card", aliases: ["credit card", "credit card bill"] },
  { slug: "education-fees", label: "Education Fees", aliases: ["education fees", "education fee"] },
];

export const FASTAG_CATEGORY = {
  slug: "fastag",
  label: "FASTag",
  aliases: ["fastag", "fas tag", "fast tag"],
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

/**
 * True only after the operator sets PAY2ALL_WALLET_READY=1.
 * Does not call the provider or read a live balance. Until it is set,
 * admin Approve records success in the app and must not debit the wallet.
 */
export function pay2allWalletReady() {
  const v = String(process.env.PAY2ALL_WALLET_READY || "")
    .trim()
    .toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

export function pay2allMode() {
  const m = String(process.env.PAY2ALL_MODE || "LIVE").trim().toUpperCase();
  return m === "UAT" ? "UAT" : "LIVE";
}

/** Bus booking uses the same mode switch as recharge (`PAY2ALL_MODE`, default LIVE). */
export function pay2allBusMode() {
  return pay2allMode();
}

/**
 * Flight search defaults to LIVE (real GDS). Set PAY2ALL_FLIGHT_MODE=UAT for sandbox.
 * Override with PAY2ALL_FLIGHT_MODE or PAY2ALL_MODE.
 */
export function pay2allFlightMode() {
  const m = String(
    process.env.PAY2ALL_FLIGHT_MODE || process.env.PAY2ALL_MODE || "LIVE",
  )
    .trim()
    .toUpperCase();
  return m === "UAT" ? "UAT" : "LIVE";
}

/**
 * Hotel search uses the same token as flights and buses.
 * Defaults to LIVE. Set PAY2ALL_HOTEL_MODE=UAT only for a sandbox catalogue.
 */
export function pay2allHotelMode() {
  const m = String(
    process.env.PAY2ALL_HOTEL_MODE || process.env.PAY2ALL_MODE || "LIVE",
  )
    .trim()
    .toUpperCase();
  return m === "UAT" ? "UAT" : "LIVE";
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
export function pay2allClientIdForOrder(orderNo, serviceType = "mobile") {
  const st = String(serviceType || "mobile").trim().toLowerCase();
  if (st === "bill") return `SH-BP-${Number(orderNo)}`.slice(0, 64);
  if (st === "fastag") return `SH-FT-${Number(orderNo)}`.slice(0, 64);
  return `SH-RC-${Number(orderNo)}`.slice(0, 64);
}

/** Idempotent Pay2All client_id for a bus booking row (booking_id is already unique). */
export function pay2allClientIdForBusBooking(bookingId) {
  const bid = String(bookingId || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 48);
  return `SH-BUS-${bid}`.slice(0, 64);
}

export function isBbpsServiceType(serviceType) {
  const st = String(serviceType || "").trim().toLowerCase();
  return st === "bill" || st === "fastag";
}

/**
 * @param {typeof fetch} [fetchImpl] — inject for unit tests
 */
export async function pay2allRequest(path, { method = "GET", body, query, mode, fetchImpl } = {}) {
  const token = String(process.env.PAY2ALL_API_TOKEN || "").trim();
  if (!token) {
    const err = new Error("Provider token is not configured.");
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
    const msg = hideProviderBrand(String(data.message || text).slice(0, 200), "request failed");
    const err = new Error(`Provider HTTP ${res.status}: ${msg}`);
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
  const message = hideProviderBrand(String(envelope?.message || "").slice(0, 240));
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const balance = Number(raw.balance);
  const ok = statusId === 1 && Number.isFinite(balance);
  return {
    ok,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: ok
      ? message || "Wallet balance fetched successfully."
      : message || "Wallet balance unavailable.",
    organization: hideProviderBrand(String(raw.organization || "").slice(0, 120), "Provider"),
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
  const message = hideProviderBrand(String(envelope?.message || "").slice(0, 240));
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
      const category = hideProviderBrand(String(p?.category || "Other").slice(0, 80), "Other") || "Other";
      return {
        id: String(p?.plan_id || `plan-${category}-${normalized}-${i}`).slice(0, 80),
        amount: normalized,
        validity: hideProviderBrand(String(p?.validity || "").slice(0, 80)),
        description: hideProviderBrand(String(p?.description || p?.desc || "").slice(0, 280)),
        data: p?.data != null ? hideProviderBrand(String(p.data).slice(0, 120)) : "",
        category,
      };
    })
    .filter(Boolean)
    .slice(0, 200);

  let categories = Array.isArray(raw.categories)
    ? raw.categories.map((c) => hideProviderBrand(String(c).slice(0, 80))).filter(Boolean)
    : Array.isArray(raw.groups)
      ? raw.groups.map((c) => hideProviderBrand(String(c).slice(0, 80))).filter(Boolean)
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
    message: hideProviderBrand(ok ? message || `${plans.length} plan(s) found.` : message || "Plans unavailable.", "Plans unavailable."),
    providerId: Number(raw.provider_id) || null,
    providerName: hideProviderBrand(String(raw.provider_name || "").slice(0, 80), "Operator"),
    type: String(raw.type || "").slice(0, 20).toLowerCase() || null,
    circleId: raw.circle_id != null ? Number(raw.circle_id) : null,
    circleName: raw.circle_name != null ? hideProviderBrand(String(raw.circle_name).slice(0, 80)) : null,
    categories,
    plans,
    count: plans.length,
  };
}

export function sanitizePay2allCirclesEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = hideProviderBrand(String(envelope?.message || "").slice(0, 240));
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const circlesIn = Array.isArray(raw.circles) ? raw.circles : [];
  const circles = circlesIn
    .map((c) => {
      const id = Number(c?.circle_id ?? c?.id);
      const name = hideProviderBrand(String(c?.name || c?.circle_name || "").trim().slice(0, 80), "Circle");
      if (!Number.isFinite(id) || id <= 0 || !name) return null;
      return { circleId: id, name };
    })
    .filter(Boolean)
    .slice(0, 64);
  return {
    ok: statusId === 1 && circles.length > 0,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: hideProviderBrand(
      message || (circles.length ? `${circles.length} circle(s).` : "Circles unavailable."),
      "Circles unavailable.",
    ),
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

/** Normalize slug for fuzzy category match. */
function normSlug(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[_/]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/**
 * Map our menu slug → live Pay2All billerSlug from categories list.
 * @returns {{ slug: string, name: string } | null}
 */
export function resolveCategorySlug(wantedSlug, liveCategories) {
  const want = normSlug(wantedSlug);
  const list = Array.isArray(liveCategories) ? liveCategories : [];
  const exact = list.find((c) => normSlug(c.billerSlug || c.slug) === want);
  if (exact) {
    return {
      slug: String(exact.billerSlug || exact.slug),
      name: String(exact.name || exact.billerSlug || ""),
    };
  }
  const known =
    BILL_PAYMENT_CATEGORIES.find((c) => c.slug === want) ||
    (want === FASTAG_CATEGORY.slug ? FASTAG_CATEGORY : null);
  const aliases = known
    ? [known.slug, known.label, ...(known.aliases || [])].map(normSlug)
    : [want];
  for (const c of list) {
    const slug = normSlug(c.billerSlug || c.slug);
    const name = normSlug(c.name);
    if (aliases.some((a) => a && (slug === a || name === a || slug.includes(a) || name.includes(a)))) {
      return { slug: String(c.billerSlug || c.slug), name: String(c.name || c.billerSlug || "") };
    }
  }
  return null;
}

/** GET /bbps/categories — read-only; never returns wallet/token. */
export async function pay2allBbpsCategories({ mode } = {}, { fetchImpl } = {}) {
  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BBPS_CATEGORIES, {
    method: "GET",
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizeBbpsCategoriesEnvelope(envelope);
}

export function sanitizeBbpsCategoriesEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = hideProviderBrand(String(envelope?.message || "").slice(0, 240));
  const raw = Array.isArray(envelope?.data) ? envelope.data : [];
  const categories = raw
    .map((c) => {
      const slug = String(c?.billerSlug || c?.slug || "").trim().slice(0, 80);
      const name = hideProviderBrand(String(c?.name || slug).trim().slice(0, 120), slug);
      if (!slug) return null;
      return { name, billerSlug: slug };
    })
    .filter(Boolean)
    .slice(0, 80);
  return {
    ok: statusId === 1 && categories.length > 0,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: hideProviderBrand(
      message || (categories.length ? `${categories.length} categor${categories.length === 1 ? "y" : "ies"}.` : "Categories unavailable."),
      "Categories unavailable.",
    ),
    categories,
    count: categories.length,
  };
}

/** Menu + live availability for Bill Payment / FASTag. */
export async function pay2allBbpsMenu({ includeFastag = true } = {}, { fetchImpl } = {}) {
  const live = await pay2allBbpsCategories({}, { fetchImpl });
  const items = BILL_PAYMENT_CATEGORIES.map((c) => {
    const resolved = live.ok ? resolveCategorySlug(c.slug, live.categories) : null;
    return {
      slug: c.slug,
      label: c.label,
      available: Boolean(resolved),
      liveSlug: resolved?.slug || "",
      liveName: resolved?.name || "",
    };
  });
  let fastag = null;
  if (includeFastag) {
    const resolved = live.ok ? resolveCategorySlug(FASTAG_CATEGORY.slug, live.categories) : null;
    fastag = {
      slug: FASTAG_CATEGORY.slug,
      label: FASTAG_CATEGORY.label,
      available: Boolean(resolved),
      liveSlug: resolved?.slug || "",
      liveName: resolved?.name || "",
    };
  }
  return {
    ok: live.ok,
    statusId: live.statusId,
    message: live.message,
    blocked: !live.ok,
    blockReason: live.ok ? "" : live.message,
    categories: items,
    fastag,
    liveCategories: live.categories,
  };
}

/** GET /bbps/billers?category= — read-only. */
export async function pay2allBbpsBillers({ category, mode } = {}, { fetchImpl } = {}) {
  const cat = String(category || "").trim();
  if (!cat) {
    const err = new Error("category is required.");
    err.status = 400;
    throw err;
  }
  // Resolve menu slug → live slug when possible.
  let liveSlug = cat;
  try {
    const cats = await pay2allBbpsCategories({ mode }, { fetchImpl });
    if (cats.ok) {
      const resolved = resolveCategorySlug(cat, cats.categories);
      if (resolved) liveSlug = resolved.slug;
    }
  } catch {
    /* use requested slug */
  }
  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BBPS_BILLERS, {
    method: "GET",
    query: { category: liveSlug },
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizeBbpsBillersEnvelope(envelope, liveSlug);
}

export function sanitizeBbpsBillersEnvelope(envelope, categorySlug = "") {
  const statusId = Number(envelope?.status_id);
  const message = String(envelope?.message || "").slice(0, 240);
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const billersIn = Array.isArray(raw.billers) ? raw.billers : [];
  const educationSlug = String(categorySlug || "")
    .trim()
    .toLowerCase()
    .replace(/[_/]+/g, "-")
    .replace(/\s+/g, "-");
  const educationFees = educationSlug === "education-fees" || educationSlug === "education-fee";
  const billers = billersIn
    .map((b) => {
      const billerId = String(b?.billerId || b?.biller_id || "").trim().slice(0, 80);
      const billerName = hideProviderBrand(
        String(b?.billerName || b?.biller_name || "").trim().slice(0, 160),
        "Biller",
      );
      if (!billerId || !billerName) return null;
      if (!educationFees) return { billerId, billerName };
      // One-time Education Fees reads keep real Pay2All place fields. Customer visits do not use this path.
      return { billerId, billerName, ...keepEducationFeesCatalogFields(b) };
    })
    .filter(Boolean)
    .slice(0, educationFees ? 20000 : 500);
  return {
    ok: statusId === 1 && billers.length > 0,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: hideProviderBrand(
      message || (billers.length ? `${billers.length} biller(s).` : "Billers unavailable."),
      "Billers unavailable.",
    ),
    category: String(categorySlug || raw.title || "").slice(0, 80),
    title: hideProviderBrand(String(raw.title || categorySlug || "").slice(0, 120), "Bill Payment"),
    billers,
    count: billers.length,
  };
}

/** GET /bbps/billers/:billerId — form fields; read-only. */
export async function pay2allBbpsBillerDetails({ billerId, mode } = {}, { fetchImpl } = {}) {
  const id = String(billerId || "").trim();
  if (!id) {
    const err = new Error("biller_id is required.");
    err.status = 400;
    throw err;
  }
  const path = `${PAY2ALL_ENDPOINTS.BBPS_BILLERS}/${encodeURIComponent(id)}`;
  const envelope = await pay2allRequest(path, {
    method: "GET",
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizeBbpsBillerDetailsEnvelope(envelope);
}

export function sanitizeBbpsBillerDetailsEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = hideProviderBrand(String(envelope?.message || "").slice(0, 240));
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const paramsIn = Array.isArray(raw.params) ? raw.params : [];
  const params = paramsIn
    .map((p) => ({
      paramName: hideProviderBrand(String(p?.paramName || p?.name || "").slice(0, 120), "Field"),
      dataType: String(p?.dataType || "ALPHANUMERIC").slice(0, 40),
      optional: String(p?.optional ?? "false").toLowerCase() === "true",
      minLength: String(p?.minLength ?? "").slice(0, 10),
      maxLength: String(p?.maxLength ?? "").slice(0, 10),
      regex: p?.regex != null ? String(p.regex).slice(0, 200) : "",
      values: Array.isArray(p?.values)
        ? p.values.map((v) => hideProviderBrand(String(v).slice(0, 80), String(v).slice(0, 80))).slice(0, 40)
        : [],
    }))
    .filter((p) => p.paramName)
    .slice(0, 40);
  const paymentBy = String(raw.payment_by || raw.payment?.paymentBy || "").toLowerCase().slice(0, 20);
  const walletLimit = raw.payment?.walletLimit && typeof raw.payment.walletLimit === "object"
    ? {
        min: Number(raw.payment.walletLimit.min) || null,
        max: Number(raw.payment.walletLimit.max) || null,
      }
    : null;
  const gatewayLimit = raw.payment?.gatewayLimit && typeof raw.payment.gatewayLimit === "object"
    ? {
        min: Number(raw.payment.gatewayLimit.min) || null,
        max: Number(raw.payment.gatewayLimit.max) || null,
      }
    : null;
  return {
    ok: statusId === 1 && Boolean(raw.billerId || raw.biller_id),
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: hideProviderBrand(message || "Biller details.", "Biller details."),
    billerId: String(raw.billerId || raw.biller_id || "").slice(0, 80),
    billerName: hideProviderBrand(String(raw.billerName || raw.biller_name || "").slice(0, 160), "Biller"),
    fetchRequirement: String(raw.fetchRequirement || "MANDATORY").slice(0, 40),
    params,
    paymentBy: paymentBy || "wallet",
    walletAllowed: paymentBy !== "gateway",
    walletLimit,
    gatewayLimit,
  };
}

/**
 * POST /bbps/fetch — read-only (no wallet debit).
 * Never returns wallet balance.
 */
export async function pay2allBbpsFetch(
  { billerId, params, mobileNumber, mode },
  { fetchImpl } = {},
) {
  const id = String(billerId || "").trim();
  if (!id) {
    const err = new Error("biller_id is required.");
    err.status = 400;
    throw err;
  }
  if (!params || typeof params !== "object" || Array.isArray(params)) {
    const err = new Error("params object is required.");
    err.status = 400;
    throw err;
  }
  const cleanParams = {};
  for (const [k, v] of Object.entries(params)) {
    const key = String(k).slice(0, 120);
    if (!key) continue;
    cleanParams[key] = String(v ?? "").slice(0, 200);
  }
  const body = {
    biller_id: id,
    params: cleanParams,
  };
  const mobile = String(mobileNumber || "").replace(/\D/g, "").slice(0, 10);
  if (mobile.length === 10) body.mobile_number = mobile;

  const envelope = await pay2allRequest(PAY2ALL_ENDPOINTS.BBPS_FETCH, {
    method: "POST",
    body,
    mode: mode || pay2allMode(),
    fetchImpl,
  });
  return sanitizeBbpsFetchEnvelope(envelope);
}

export function sanitizeBbpsFetchEnvelope(envelope) {
  const statusId = Number(envelope?.status_id);
  const message = hideProviderBrand(String(envelope?.message || "").slice(0, 240));
  const raw = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const amountRaw = Number(raw.amount);
  const amount = Number.isFinite(amountRaw) ? Math.round(amountRaw * 100) / 100 : null;
  const referenceId = String(raw.referenceId || raw.reference_id || "").slice(0, 120);
  const ok = statusId === 1 && Boolean(referenceId) && amount != null && amount > 0;
  return {
    ok,
    statusId: Number.isFinite(statusId) ? statusId : 0,
    message: hideProviderBrand(ok ? message || "Bill fetched." : message || "Bill fetch failed.", "Bill fetch failed."),
    amount,
    /** Integer INR for Pi order (ceil paise). */
    amountInr: amount != null ? Math.max(1, Math.ceil(amount)) : null,
    currentBalance: raw.currentBalance != null ? Number(raw.currentBalance) : null,
    dueDate: raw.dueDate != null ? String(raw.dueDate).slice(0, 40) : "",
    billDate: raw.billDate != null ? String(raw.billDate).slice(0, 40) : "",
    customerName: raw.customerName != null ? hideProviderBrand(String(raw.customerName).slice(0, 160)) : "",
    billNumber: raw.billNumber != null ? String(raw.billNumber).slice(0, 80) : "",
    billPeriod: raw.billPeriod != null ? String(raw.billPeriod).slice(0, 80) : "",
    referenceId,
    additionalInfo: Array.isArray(raw.additionalInfo)
      ? raw.additionalInfo
          .map((x) => ({
            name: hideProviderBrand(String(x?.name || x?.key || "").slice(0, 80), "Info"),
            value: hideProviderBrand(String(x?.value ?? "").slice(0, 160)),
          }))
          .filter((x) => x.name)
          .slice(0, 20)
      : [],
  };
}

/**
 * POST /bbps/pay — LIVE wallet debit. Admin-only via order submit.
 * Strips walletBalance from mapped results.
 */
export async function pay2allBbpsPay(
  { clientId, billerId, referenceId, params, amount, mobile, mode },
  { fetchImpl } = {},
) {
  const body = {
    client_id: String(clientId).slice(0, 64),
    biller_id: String(billerId).slice(0, 80),
    reference_id: String(referenceId).slice(0, 120),
    params: params && typeof params === "object" ? params : {},
    amount: Number(amount),
    mobile: String(mobile || "").replace(/\D/g, "").slice(0, 10),
  };
  if (!body.client_id || !body.biller_id || !body.reference_id) {
    const err = new Error("client_id, biller_id and reference_id are required.");
    err.status = 400;
    throw err;
  }
  if (!Number.isFinite(body.amount) || body.amount <= 0) {
    const err = new Error("amount must be a positive number.");
    err.status = 400;
    throw err;
  }
  if (!/^[6-9]\d{9}$/.test(body.mobile)) {
    const err = new Error("mobile must be a valid 10-digit Indian number.");
    err.status = 400;
    throw err;
  }
  return pay2allRequest(PAY2ALL_ENDPOINTS.BBPS_PAY, {
    method: "POST",
    body,
    mode: mode || pay2allMode(),
    fetchImpl,
  });
}

/** GET /bbps/transactions/:clientId */
export async function pay2allBbpsCheckStatus({ clientId, mode } = {}, { fetchImpl } = {}) {
  const id = String(clientId || "").trim().slice(0, 64);
  if (!id) {
    const err = new Error("client_id is required.");
    err.status = 400;
    throw err;
  }
  const path = `${PAY2ALL_ENDPOINTS.BBPS_TRANSACTIONS}/${encodeURIComponent(id)}`;
  return pay2allRequest(path, {
    method: "GET",
    mode: mode || pay2allMode(),
    fetchImpl,
  });
}

/**
 * Map BBPS pay / status envelope → same shape as mapPay2allResult.
 * Never maps walletBalance.
 */
export function mapPay2allBbpsResult(envelope) {
  const topStatus = Number(envelope?.status_id);
  const data = envelope?.data && typeof envelope.data === "object" ? envelope.data : {};
  const nestedStatus = Number(data.statusId ?? data.status_id);
  const statusId = Number.isFinite(nestedStatus) && nestedStatus > 0 ? nestedStatus : topStatus;
  const message = String(envelope?.message || data.message || data.status || "").slice(0, 400);
  const txnId = String(data.id || data.txn_id || "").slice(0, 120);
  const orderId = String(data.orderId || data.order_id || "").slice(0, 120);
  const utr = String(data.utr || data.reportId || data.report_id || "").slice(0, 120);
  const transactionId = (utr || txnId || orderId).slice(0, 120);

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
    refunded: refundPending,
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
    if (path.endsWith("/bbps/categories")) {
      return jsonResponse({
        status_id: 1,
        message: "Request successful.",
        data: [
          { name: "Electricity", billerSlug: "electricity" },
          { name: "Water", billerSlug: "water" },
          { name: "Gas", billerSlug: "gas" },
          { name: "Broadband Postpaid", billerSlug: "broadband-postpaid" },
          { name: "Cable TV", billerSlug: "cable-tv" },
          { name: "Landline Postpaid", billerSlug: "landline-postpaid" },
          { name: "Mobile Postpaid", billerSlug: "mobile-postpaid" },
          { name: "LPG Gas", billerSlug: "lpg-gas" },
          { name: "Loan Repayment", billerSlug: "loan-repayment" },
          { name: "Insurance", billerSlug: "insurance" },
          { name: "Credit Card", billerSlug: "credit-card" },
          { name: "Education Fees", billerSlug: "education-fees" },
          { name: "FASTag", billerSlug: "fastag" },
        ],
      });
    }
    if (path.includes("/bbps/billers/") && !path.endsWith("/bbps/billers")) {
      const billerId = decodeURIComponent(path.split("/bbps/billers/")[1] || "");
      return jsonResponse({
        status_id: 1,
        message: "Request successful.",
        data: {
          billerId,
          billerName: `Mock Biller ${billerId}`,
          fetchRequirement: "MANDATORY",
          params: [
            {
              paramName: "Consumer Number",
              dataType: "NUMERIC",
              optional: "false",
              minLength: "6",
              maxLength: "16",
            },
          ],
          payment_by: "wallet",
          payment: {
            paymentBy: "wallet",
            walletAllowed: true,
            walletLimit: { min: 1, max: 500000 },
            gatewayLimit: { min: 1, max: 200000 },
          },
        },
      });
    }
    if (path.endsWith("/bbps/billers") || path.includes("/bbps/billers?")) {
      const category = u.searchParams.get("category") || "electricity";
      return jsonResponse({
        status_id: 1,
        message: "Request successful.",
        data: {
          title: category,
          billers: [
            { billerId: `MOCK-${category.toUpperCase()}-1`, billerName: `Mock ${category} 1` },
            { billerId: `MOCK-${category.toUpperCase()}-2`, billerName: `Mock ${category} 2` },
          ],
        },
      });
    }
    if (path.endsWith("/bbps/fetch") && (init.method || "GET").toUpperCase() === "POST") {
      const body = JSON.parse(init.body || "{}");
      const consumer = String(body.params?.["Consumer Number"] || "");
      if (consumer.endsWith("0")) {
        return jsonResponse({
          status_id: 2,
          message: "Bill not found (mock).",
          data: { ok: false, message: "Bill not found (mock)." },
        });
      }
      return jsonResponse({
        status_id: 1,
        message: "Request successful.",
        data: {
          ok: true,
          amount: 540,
          currentBalance: null,
          dueDate: "2026-12-20",
          billDate: "2026-12-01",
          customerName: "Mock Customer",
          billNumber: "BILL-MOCK-001",
          billPeriod: "Monthly",
          referenceId: `FETCH-${body.biller_id || "X"}`,
          additionalInfo: [],
          message: "Successful",
        },
      });
    }
    if (path.endsWith("/bbps/pay") && (init.method || "GET").toUpperCase() === "POST") {
      const body = JSON.parse(init.body || "{}");
      const clientId = String(body.client_id || "");
      if (store.has(clientId)) return jsonResponse(store.get(clientId));
      const last = String(body.mobile || "").slice(-1);
      let status_id = 1;
      if (last === "1") status_id = 2;
      else if (last === "2") status_id = 3;
      const payload =
        status_id === 1
          ? {
              status_id: 1,
              message: "Payment successful (mock).",
              data: {
                id: `MOCK-BILL-${clientId}`,
                kind: "BILL",
                status: "SUCCESS",
                statusId: 1,
                amount: body.amount,
                orderId: `MOCK-ORD-${clientId}`,
                utr: `MOCKUTR${clientId.slice(-6)}`,
                reportId: `MOCK-RPT-${clientId}`,
                clientId,
                message: "Payment successful (mock).",
                walletBalance: 9999,
              },
            }
          : status_id === 3
            ? {
                status_id: 3,
                message: "PENDING",
                data: {
                  id: `MOCK-BILL-${clientId}`,
                  kind: "BILL",
                  status: "PENDING",
                  statusId: 3,
                  amount: body.amount,
                  clientId,
                  walletBalance: 9999,
                },
              }
            : {
                status_id: 2,
                message: "Payment failed (mock).",
                data: {
                  id: `MOCK-BILL-${clientId}`,
                  kind: "BILL",
                  status: "FAILED",
                  statusId: 2,
                  amount: body.amount,
                  clientId,
                  walletBalance: 9999,
                },
              };
      store.set(clientId, payload);
      return jsonResponse(payload);
    }
    if (path.includes("/bbps/transactions/")) {
      const clientId = decodeURIComponent(path.split("/bbps/transactions/")[1] || "");
      if (store.has(clientId)) return jsonResponse(store.get(clientId));
      return jsonResponse({
        status_id: 1,
        message: "SUCCESS",
        data: {
          id: `MOCK-BILL-${clientId}`,
          clientId,
          status: "SUCCESS",
          statusId: 1,
          amount: 540,
          orderId: `MOCK-ORD-${clientId}`,
          utr: "MOCKUTRBBPS",
          reportId: null,
          message: "Success (mock status).",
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
