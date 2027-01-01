/**
 * User-to-app Pi create + incomplete check.
 *
 * The Pi SDK posts to {backendURL}/v2/payments/user_to_app and GETs
 * {backendURL}/v2/payments/incomplete with axios. A missing route (double /v2,
 * or a path this app never published) is HTTP 404, and axios's default message
 * is "Request failed with status code 404" — that is what Pay by Pi showed.
 *
 * These helpers forward the call to the Platform API on the canonical /v2 base.
 * If create returns 404 and this user has a stuck incomplete payment, that
 * payment is cancelled or completed once and create is retried. This does not
 * create an app-to-user payment and does not write a paid order.
 */

const START_FAILED = "We couldn't start the Pi payment. Please try again.";

function resolvePiApiBase() {
  const explicit = String(process.env.PI_API_BASE || "").trim();
  if (explicit) return explicit.replace(/\/$/, "");
  return "https://api.minepi.com/v2";
}

function piApiKey() {
  return String(process.env.PI_NETWORK_API_KEY || process.env.PI_API_KEY || "").trim();
}

function extractBearer(authorizationHeader) {
  const match = /^Bearer\s+(\S+)/i.exec(String(authorizationHeader || "").trim());
  return match ? match[1].trim() : "";
}

function startError(status = 502) {
  const err = new Error(START_FAILED);
  err.status = status;
  return err;
}

export function customerPaymentError(err, fallback = START_FAILED) {
  const status = Number(err?.status) || 500;
  const raw = String(err?.message || "").trim();
  const leak =
    /request failed with status code/i.test(raw) ||
    /\bstatus code\b/i.test(raw) ||
    /\b(pay\s*2\s*all|pay2all|axios|not found|invalid_token|missing_authorization)\b/i.test(raw) ||
    /\b[45]\d{2}\b/.test(raw);
  const safeStatus = status >= 400 && status < 600 ? status : 502;
  if (!raw || leak) {
    return { status: status === 401 ? 401 : safeStatus, message: fallback };
  }
  if (status === 401 || status === 400 || status === 403 || status === 503) {
    return { status, message: raw };
  }
  return { status: safeStatus === 502 && status === 500 ? 500 : safeStatus, message: fallback };
}

async function piFetch(path, { method = "GET", body, token, key } = {}) {
  const headers = { Accept: "application/json" };
  if (key) headers.Authorization = `Key ${key}`;
  else if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (typeof body === "string") {
    headers["Content-Type"] = "application/json";
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`${resolvePiApiBase()}${path}`, { method, headers, body: payload });
  } catch {
    throw startError(503);
  }
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  return { status: res.status, data };
}

function paymentFromIncomplete(data) {
  if (!data || typeof data !== "object" || data.exists === false) return null;
  const payment = data.payment && typeof data.payment === "object" ? data.payment : null;
  if (payment?.identifier) return payment;
  return null;
}

/** Cancel a payment with no blockchain tx, or complete one that already has a txid. */
async function clearIncomplete(token) {
  const key = piApiKey();
  if (!key || !token) return false;
  const looked = await piFetch("/payments/incomplete", { token });
  if (looked.status === 404 || looked.status >= 400) return false;
  const payment = paymentFromIncomplete(looked.data);
  if (!payment?.identifier) return false;
  const id = encodeURIComponent(String(payment.identifier));
  const txid = String(payment.transaction?.txid || "").trim();
  try {
    const done = txid
      ? await piFetch(`/payments/${id}/complete`, { method: "POST", key, body: { txid } })
      : await piFetch(`/payments/${id}/cancel`, { method: "POST", key, body: {} });
    return done.status >= 200 && done.status < 300;
  } catch {
    return false;
  }
}

function requireBearer(authorizationHeader) {
  const token = extractBearer(authorizationHeader);
  if (!token) {
    const err = new Error("Pi sign-in required. Open this page in Pi Browser and try again.");
    err.status = 401;
    throw err;
  }
  return token;
}

export async function readIncompletePayment(authorizationHeader) {
  const token = requireBearer(authorizationHeader);
  const looked = await piFetch("/payments/incomplete", { token });
  if (looked.status === 404) return { exists: false };
  if (looked.status >= 400) throw startError(looked.status === 401 ? 401 : 502);
  if (!looked.data || typeof looked.data !== "object") return { exists: false };
  return looked.data;
}

export async function createUserToAppPayment(authorizationHeader, rawBody) {
  const token = requireBearer(authorizationHeader);
  const text = typeof rawBody === "string" ? rawBody : JSON.stringify(rawBody ?? {});
  let parsed;
  try {
    parsed = JSON.parse(text || "{}");
  } catch {
    throw startError(400);
  }
  const amount = Number(parsed?.payment?.amount);
  if (!parsed?.payment || typeof parsed.payment !== "object" || !Number.isFinite(amount) || amount <= 0) {
    throw startError(400);
  }
  // Same body the SDK built, including the Pi amount. Do not reprice.
  let result = await piFetch("/payments/user_to_app", { method: "POST", token, body: text });
  if (result.status === 404 && (await clearIncomplete(token))) {
    result = await piFetch("/payments/user_to_app", { method: "POST", token, body: text });
  }
  if (result.status >= 400 || !result.data?.identifier) {
    throw startError(result.status === 401 ? 401 : 502);
  }
  return result.data;
}
