import { friendlyPaymentMessage } from "./customerPaymentMessage";
import { browserSessionHeaders, clearBrowserSession, ensureCsrfToken } from "./csrf";
import { rewritePiPaymentUrl } from "./piPaymentUrl";

export { friendlyPaymentMessage };

/** Pi GCV: exactly 1 Pi = 314159 USD. Pi Amount = USD / 314159 (never market price). */
export const PI_USD_VALUE = 314159;
export const PI_GCV_USD = PI_USD_VALUE;
/** Display string for the rate — always `$314159`, never locale-comma formatted */
export const PI_USD_RATE_LABEL = `$${PI_USD_VALUE}`;
/** Exact UI copy: `1 Pi = $314159` */
export const PI_USD_RATE_COPY = `1 Pi = ${PI_USD_RATE_LABEL}`;
/** Fixed catalog FX for INR inventory → USD (display + client preview only; server re-prices). */
export const DEMO_INR_PER_USD = 83;

export const PI_SDK_URL = "https://sdk.minepi.com/pi-sdk.js";
/**
 * Do not set script.integrity / crossOrigin on the Pi SDK tag.
 * sdk.minepi.com does not send Access-Control-Allow-Origin, so anonymous
 * CORS + SRI fails in Pi Browser with “network or SRI mismatch”.
 */

export type PiPaymentResult = {
  bookingStatus?: string;
  mode: "pi" | "sandbox-demo";
  paymentId?: string;
  txid?: string;
  amountPi: number;
};

export type PiConnectionState =
  | { status: "idle" }
  | { status: "connecting"; detail: string }
  | { status: "ready"; inPiBrowser: true; sandbox: boolean; hasBridge: boolean }
  | { status: "sandbox-fallback"; reason: string; sandbox: boolean }
  | { status: "error"; message: string };

type PiPaymentDTO = {
  amount: number;
  memo: string;
  metadata: Record<string, string>;
};

type PiCallbacks = {
  onReadyForServerApproval: (paymentId: string) => void;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void;
  onCancel: (paymentId: string) => void;
  onError: (error: Error, payment?: unknown) => void;
};

type PiSDK = {
  init: (config: { version: string; sandbox?: boolean }) => void;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: unknown) => void,
  ) => Promise<{ accessToken?: string; user?: { username?: string } }>;
  createPayment: (paymentData: PiPaymentDTO, callbacks: PiCallbacks) => void;
};

declare global {
  interface Window {
    Pi?: PiSDK;
  }
}

const PI_AUTH_SCOPES = ["username", "payments", "wallet_address"];
/** Pi SDK is ~1MB; Pi Browser / Sandbox on mobile often needs >5s. */
const LOAD_TIMEOUT_MS = 20_000;
const INIT_TIMEOUT_MS = 8_000;
/** Must exceed LOAD + INIT — previous 5s budget caused false “Timed out connecting”. */
const CONNECT_BUDGET_MS = 30_000;
const AUTH_TIMEOUT_MS = 45_000;
const PAY_TIMEOUT_MS = 120_000;

let scriptPromise: Promise<void> | null = null;
let initDone = false;
/** Latest Pi access token from authenticate — required by the payment bridge. */
let piAccessToken = "";

export function getPiAccessToken(): string {
  return piAccessToken;
}

function rememberPiAccessToken(token?: string) {
  const next = String(token || "").trim();
  if (next) piAccessToken = next;
}

export function inrToUsd(inr: number): number {
  return Math.round((Number(inr) / DEMO_INR_PER_USD) * 100) / 100;
}

/** GCV: Pi Amount = USD Price / 314159 */
export function usdToPi(usd: number): number {
  const dollars = Number(usd);
  if (!Number.isFinite(dollars) || dollars <= 0) return 0;
  const scaled = Math.round((dollars * 1e7) / PI_GCV_USD);
  return scaled / 1e7;
}

export function inrToPi(inr: number): number {
  return usdToPi(inrToUsd(inr));
}

/** Customer-entered fare → GCV π (USD ÷ 314159; INR first converts via catalog FX). */
export function fareToPi(currency: "INR" | "USD", amount: number): number {
  if (currency === "USD") return usdToPi(amount);
  return inrToPi(amount);
}

/** Encode a customer-entered flight fare as a catalog product id (server-priced). */
export function flightFareProductId(currency: "INR" | "USD", amount: number): string | null {
  if (currency === "INR") {
    const rupees = Math.round(Number(amount));
    if (!Number.isInteger(rupees) || rupees < 500 || rupees > 500000) return null;
    return `fb-inr-${rupees}`;
  }
  const cents = Math.round(Number(amount) * 100);
  if (!Number.isInteger(cents) || cents < 500 || cents > 1_000_000) return null;
  return `fb-usd-${cents}`;
}

export function formatPi(amount: number): string {
  return `${amount.toFixed(7)} π`;
}

/** Plain π figure for GCV lines (trim trailing zeros). */
export function formatPiPlain(amount: number): string {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return "0";
  return n.toFixed(7).replace(/\.?0+$/, "");
}

/** UI copy: exactly `1 Pi = $314159` */
export function formatPiUsdRate(): string {
  return PI_USD_RATE_COPY;
}

/**
 * Listing-card GCV line — Pi only (no INR/₹ display).
 * Uses the same catalog INR → USD → USD/314159 path as the server.
 */
export function formatInrPiGcv(inr: number): string {
  const pi = formatPiPlain(inrToPi(inr));
  return `π ${pi} (${PI_USD_RATE_COPY})`;
}

/** Customer-facing catalog price in Pi (symbol). */
export function formatCatalogPi(inr: number): string {
  return formatPi(inrToPi(inr));
}

/** True when framed by PiNet / Pi Sandbox (desktop Sandbox UA is often not PiBrowser). */
function framedByPiHost(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const origins = window.location.ancestorOrigins;
    if (origins && origins.length > 0) {
      for (let i = 0; i < origins.length; i++) {
        if (/\.pinet\.com$|\.minepi\.com$|^https:\/\/minepi\.com$/i.test(origins[i])) {
          return true;
        }
      }
    }
  } catch {
    /* ignore */
  }
  try {
    if (window.self !== window.top) {
      const ref = String(document.referrer || "");
      if (/\.pinet\.com|\.minepi\.com/i.test(ref)) return true;
      // Cross-origin parent with empty referrer — still likely Pi embed when sandbox host.
      if (!ref && isPiSandbox()) return true;
    }
  } catch {
    // Cross-origin frame access threw → we are embedded; treat as Pi when sandbox.
    return isPiSandbox();
  }
  return false;
}

/**
 * Pi Browser UA, or PiNet / Sandbox iframe embed.
 * Do not treat bare `window.piNetwork` as Pi — that false-positive hung on Connecting.
 */
export function inPiBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  if (/PiBrowser/i.test(navigator.userAgent || "")) return true;
  return framedByPiHost();
}

/**
 * Pi network mode for SDK init.
 * Testnet 01 (Grok `*.apps.grok.bot`) always uses sandbox Test Pi.
 * Mainnet hosts force sandbox off. Otherwise honor `VITE_PI_SANDBOX` (Vercel Mainnet sets false).
 */
function isTestnet02Host(host: string): boolean {
  return (
    host === "shubham-holidays.vercel.app" ||
    host.endsWith(".shubham-holidays.vercel.app") ||
    host.includes("shubham-holidays-testnet-02") ||
    host === "shubhamholidaysf2001.pinet.com"
  );
}

export function isPiSandbox(): boolean {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    // Testnet 01 (Grok) + Testnet 02 (Vercel) → always sandbox Test Pi.
    if (host.endsWith("apps.grok.bot") || isTestnet02Host(host)) return true;
    // Mainnet 01 / Mainnet 02 → never sandbox.
    if (
      host === "shubhamholidays.vercel.app" ||
      host === "shubham-holidays.com" ||
      host.endsWith(".shubhamholidays.vercel.app")
    ) {
      return false;
    }
  }
  const flag = String(import.meta.env.VITE_PI_SANDBOX || "").trim().toLowerCase();
  if (flag === "true" || flag === "1") return true;
  if (flag === "false" || flag === "0") return false;
  return false;
}

/** Sync initial checkout state so non–Pi Browser never paints “Connecting…”. */
export function initialPiConnectionState(): PiConnectionState {
  if (typeof window === "undefined") return { status: "idle" };
  if (!inPiBrowser()) {
    return {
      status: "sandbox-fallback",
      reason: isPiSandbox()
        ? "Open this app in Pi Browser to pay with Test Pi (sandbox). Here you can only run a local demo — it does not pay or book."
        : "Open this app in Pi Browser for Mainnet Pi payments. Here you can only run a local demo — it does not pay or book.",
      sandbox: isPiSandbox(),
    };
  }
  return { status: "connecting", detail: "Loading Pi SDK…" };
}

export function isPiSdkAvailable(): boolean {
  return typeof window !== "undefined" && Boolean(window.Pi?.createPayment && window.Pi?.init);
}

/**
 * Payment bridge is always same-origin `/api/*`.
 * Ignore any absolute VITE_PI_BRIDGE_URL so Pi Bearer tokens never leave this origin.
 */
export function piBridgeBase(): string {
  return "";
}

/** True when payments can call a bridge (same-origin by default). */
export function hasPaymentBridge(): boolean {
  return true;
}

let piPaymentProxyInstalled = false;

/**
 * Send the SDK's user-to-app create and incomplete check to this app.
 * The SDK uses axios against backendURL and shows the raw HTTP status on failure.
 */
function installPiPaymentProxy(): void {
  if (piPaymentProxyInstalled || typeof window === "undefined") return;
  piPaymentProxyInstalled = true;

  const xhr = XMLHttpRequest.prototype;
  const origOpen = xhr.open;
  const origSend = xhr.send;
  xhr.open = function open(method: string, url: string | URL, async?: boolean, username?: string | null, password?: string | null) {
    const next = rewritePiPaymentUrl(String(url));
    (this as XMLHttpRequest & { __piPay?: boolean }).__piPay = Boolean(next);
    return origOpen.call(this, method, next || url, async ?? true, username ?? null, password ?? null);
  };
  xhr.send = function send(body?: Document | XMLHttpRequestBodyInit | null) {
    if ((this as XMLHttpRequest & { __piPay?: boolean }).__piPay) {
      const headers = browserSessionHeaders();
      for (const [key, value] of Object.entries(headers)) {
        try {
          this.setRequestHeader(key, value);
        } catch {
          /* already set */
        }
      }
    }
    return origSend.call(this, body ?? null);
  };

  const origFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const next = rewritePiPaymentUrl(raw);
    if (!next) return origFetch(input, init);
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    for (const [key, value] of Object.entries(browserSessionHeaders())) headers.set(key, value);
    return origFetch(next, { ...init, headers, credentials: "include" });
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/** Load Pi SDK (classic script tag, no SRI). Safe outside Pi Browser — does not call Pi.init. */
export function loadPiSdkScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Pi SDK requires a browser."));
  }
  if (isPiSdkAvailable()) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-pi-sdk="1"]`);
    if (existing) {
      if (isPiSdkAvailable()) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Pi SDK script failed to load.")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = PI_SDK_URL;
    script.async = true;
    // No crossOrigin / integrity — Pi CDN has no CORS ACAO (SRI would fail).
    script.dataset.piSdk = "1";

    const timer = window.setTimeout(() => {
      script.remove();
      scriptPromise = null;
      reject(new Error("Timed out loading Pi SDK. Check network or try again."));
    }, LOAD_TIMEOUT_MS);

    script.onload = () => {
      window.clearTimeout(timer);
      if (!isPiSdkAvailable()) {
        scriptPromise = null;
        reject(new Error("Pi SDK loaded but window.Pi is missing."));
        return;
      }
      resolve();
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      scriptPromise = null;
      reject(
        new Error(
          "Pi SDK failed to load. Check network, refresh in Pi Browser, or use the local demo (not a real payment).",
        ),
      );
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Initialize Pi SDK. Only call inside Pi Browser — outside, Pi.init often hangs on
 * “Connecting to Pi SDK”.
 */
export async function initPiSdkInBrowser(): Promise<void> {
  installPiPaymentProxy();
  await loadPiSdkScript();
  if (!window.Pi) throw new Error("Pi SDK not available.");
  if (initDone) return;

  await withTimeout(
    new Promise<void>((resolve, reject) => {
      try {
        window.Pi!.init({ version: "2.0", sandbox: isPiSandbox() });
        initDone = true;
        // Give the SDK a tick to settle its bridge; do not wait forever.
        window.setTimeout(() => resolve(), 50);
      } catch (err) {
        // Already initialized is fine
        initDone = true;
        if (err instanceof Error && /already/i.test(err.message)) {
          resolve();
          return;
        }
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    }),
    INIT_TIMEOUT_MS,
    "Timed out initializing Pi SDK. Close other Pi prompts and retry.",
  );
}

async function connectPiInBrowser(
  onProgress?: (state: PiConnectionState) => void,
): Promise<PiConnectionState> {
  const sandbox = isPiSandbox();
  const hasBridge = hasPaymentBridge();

  onProgress?.({ status: "connecting", detail: "Loading Pi SDK…" });
  try {
    await loadPiSdkScript();
  } catch (err) {
    return {
      status: "error",
      message: err instanceof Error ? err.message : "Failed to load Pi SDK.",
    };
  }

  onProgress?.({ status: "connecting", detail: "Initializing Pi SDK…" });
  try {
    await initPiSdkInBrowser();
  } catch (err) {
    return {
      status: "error",
      message: err instanceof Error ? err.message : "Failed to initialize Pi SDK.",
    };
  }

  if (!isPiSdkAvailable()) {
    return {
      status: "error",
      message: "Pi SDK initialized but payment APIs are unavailable.",
    };
  }

  return {
    status: "ready",
    inPiBrowser: true,
    sandbox,
    hasBridge,
  };
}

/**
 * Resolve checkout connection state without hanging.
 * Outside Pi Browser we never load/init the SDK — sandbox-fallback immediately.
 * Inside Pi Browser, hard budget so “Connecting…” cannot stick forever.
 */
export async function connectPiForCheckout(
  onProgress?: (state: PiConnectionState) => void,
): Promise<PiConnectionState> {
  if (!inPiBrowser()) {
    const state = initialPiConnectionState();
    onProgress?.(state);
    return state;
  }

  try {
    const state = await withTimeout(
      connectPiInBrowser(onProgress),
      CONNECT_BUDGET_MS,
      "Timed out connecting to Pi SDK. Retry in Pi Browser, or use the local demo (not a real payment).",
    );
    onProgress?.(state);
    return state;
  } catch (err) {
    const state: PiConnectionState = {
      status: "error",
      message: err instanceof Error ? err.message : "Failed to connect to Pi SDK.",
    };
    onProgress?.(state);
    return state;
  }
}

async function postBridgeOnce(
  path: string,
  body: Record<
    string,
    string | number | boolean | Record<string, string | number | boolean> | undefined
  >,
  bearer: string,
) {
  await ensureCsrfToken();
  const res = await fetch(`${piBridgeBase()}${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${bearer}`,
      ...browserSessionHeaders(),
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: {
    error?: string;
    amountPi?: number;
    orderToken?: string;
    memo?: string;
    checkoutId?: string;
    data?: { booking?: { status?: string }; tbo?: unknown };
    ok?: boolean;
  } = {};
  try {
    data = text ? (JSON.parse(text) as typeof data) : {};
  } catch {
    /* non-JSON */
  }
  return { res, data, text };
}

async function postBridge(
  path: string,
  body: Record<
    string,
    string | number | boolean | Record<string, string | number | boolean> | undefined
  >,
) {
  const token = getPiAccessToken();
  if (!token) {
    throw new Error("Pi sign-in required before payment. Use Sign in with Pi, then pay again.");
  }
  let { res, data, text } = await postBridgeOnce(path, body, token);
  // Pi Browser may drop cookies — remint session once and retry.
  if (!res.ok && /missing browser session/i.test(String(data.error || text))) {
    clearBrowserSession();
    await ensureCsrfToken(true);
    ({ res, data, text } = await postBridgeOnce(path, body, token));
  }
  if (!res.ok) {
    const raw = typeof data.error === "string" ? data.error : text.slice(0, 240);
    throw new Error(friendlyPaymentMessage(raw || "We couldn't start the Pi payment. Please try again."));
  }
  return data;
}

/**
 * Lock catalog line on the server (browser cookie session), then create a signed order
 * from that session only — never send free-form product/qty to /api/orders.
 */
async function createServerOrder(opts: {
  kind: string;
  productId: string;
  guests?: number;
  nights?: number;
  bookingId: string;
  memo: string;
}): Promise<{ orderToken: string; amountPi: number; memo: string }> {
  const session = await postBridge("/api/checkout/sessions", {
    kind: opts.kind,
    productId: opts.productId,
    guests: opts.guests ?? 1,
    nights: opts.nights ?? 1,
    bookingId: opts.bookingId,
    memo: opts.memo,
  });
  const checkoutId = String((session as { checkoutId?: string }).checkoutId || "");
  if (!checkoutId) {
    throw new Error("Server did not lock checkout. Refresh and try again.");
  }

  const data = await postBridge("/api/orders", {
    checkoutId,
    bookingId: opts.bookingId,
    memo: opts.memo,
  });
  const orderToken = String(data.orderToken || "");
  const amountPi = Number(data.amountPi);
  if (!orderToken || !(amountPi > 0)) {
    throw new Error("Server did not return a priced order. Try again after Sign in with Pi.");
  }
  return {
    orderToken,
    amountPi,
    memo: String(data.memo || opts.memo).slice(0, 120),
  };
}

function onIncompletePaymentFound(_payment: unknown) {
  // Left for the next authenticate / bridge cycle.
}

export type PiUserSession = {
  username?: string;
  accessToken?: string;
};

/** Pi Login (authenticate) for Mainnet — open in Pi Browser. */
export async function authenticatePi(
  scopes: string[] = ["username", "payments", "wallet_address"],
): Promise<PiUserSession> {
  await initPiSdkInBrowser();
  const Pi = window.Pi;
  if (!Pi?.authenticate) {
    throw new Error("Pi SDK authenticate is unavailable. Open this app in Pi Browser.");
  }
  const auth = await withTimeout(
    Pi.authenticate(scopes, onIncompletePaymentFound),
    AUTH_TIMEOUT_MS,
    "Timed out waiting for Pi authentication. Approve the prompt and retry.",
  );
  rememberPiAccessToken(auth?.accessToken);
  return {
    username: auth?.user?.username,
    accessToken: auth?.accessToken,
  };
}

/** Explicit sandbox demo — only for outside Pi Browser (or when user opts in). */
export async function payWithSandboxDemo(opts: {
  amountInr?: number;
  amountUsd?: number;
  bookingId: string;
}): Promise<PiPaymentResult> {
  const amountPi =
    opts.amountUsd != null && opts.amountUsd > 0
      ? usdToPi(opts.amountUsd)
      : inrToPi(Number(opts.amountInr) || 0);
  if (amountPi <= 0) throw new Error("Invalid Pi amount.");
  await new Promise((r) => window.setTimeout(r, 700));
  return {
    mode: "sandbox-demo",
    amountPi,
    paymentId: `demo-${opts.bookingId}`,
  };
}

/**
 * Mainnet Pi payment via Pi.authenticate + Pi.createPayment (SDK init with sandbox: false).
 * Flow: createPayment → approve → complete → persist booking. Amount from server catalog only.
 */
export async function payWithPi(opts: {
  kind: string;
  productId: string;
  guests?: number;
  nights?: number;
  memo: string;
  bookingId: string;
  guestName?: string;
  email?: string;
  title?: string;
  subtitle?: string;
  amountInr?: number;
  meta?: Record<string, string | number | boolean>;
}): Promise<PiPaymentResult> {
  if (!opts.kind || !opts.productId) throw new Error("Missing product for checkout.");

  if (!inPiBrowser()) {
    throw new Error("Open this app in Pi Browser to pay with Pi (Mainnet).");
  }

  installPiPaymentProxy();
  await ensureCsrfToken();
  await initPiSdkInBrowser();
  const Pi = window.Pi;
  if (!Pi?.createPayment || !Pi.authenticate) {
    throw new Error("Pi SDK is not ready. Wait for Ready, then try Pay with Pi again.");
  }

  const auth = await withTimeout(
    Pi.authenticate(PI_AUTH_SCOPES, onIncompletePaymentFound),
    AUTH_TIMEOUT_MS,
    "Timed out waiting for Pi authentication. Approve the prompt in Pi Browser and retry.",
  );
  rememberPiAccessToken(auth?.accessToken);
  if (!getPiAccessToken()) {
    throw new Error("Pi authenticate did not return an access token. Retry Sign in with Pi.");
  }

  // Server looks up catalog price — client never supplies the Pi amount.
  const order = await createServerOrder({
    kind: opts.kind,
    productId: opts.productId,
    guests: opts.guests,
    nights: opts.nights,
    bookingId: opts.bookingId,
    memo: opts.memo,
  });
  const amountPi = order.amountPi;
  const orderToken = order.orderToken;

  return withTimeout(
    new Promise<PiPaymentResult>((resolve, reject) => {
      let settled = false;
      const finish = (ok: boolean, value: PiPaymentResult | Error) => {
        if (settled) return;
        settled = true;
        if (ok) resolve(value as PiPaymentResult);
        else reject(value);
      };

      try {
        Pi.createPayment(
          {
            amount: amountPi,
            memo: order.memo,
            metadata: { bookingId: opts.bookingId, orderToken },
          },
          {
            onReadyForServerApproval(paymentId) {
              postBridge("/api/payments/approve", { paymentId, orderToken }).catch((err: Error) =>
                finish(false, err instanceof Error ? err : new Error(String(err))),
              );
            },
            onReadyForServerCompletion(paymentId, txid) {
              postBridge("/api/payments/complete", {
                paymentId,
                txid,
                orderToken,
                bookingId: opts.bookingId,
                guestName: opts.guestName || "Guest",
                email: opts.email || "",
                title: opts.title || "",
                subtitle: opts.subtitle || "",
                amountInr: opts.amountInr ?? 0,
                meta: opts.meta || {},
              })
                .then((completeData) =>
                  finish(true, {
                    mode: "pi",
                    paymentId,
                    txid,
                    amountPi,
                    bookingStatus: String(
                      (completeData as { data?: { booking?: { status?: string } } })?.data?.booking
                        ?.status || "confirmed",
                    ),
                  }),
                )
                .catch((err: Error) =>
                  finish(false, err instanceof Error ? err : new Error(String(err))),
                );
            },
            onCancel() {
              finish(false, new Error("Pi payment cancelled."));
            },
            onError(error) {
              finish(false, new Error(friendlyPaymentMessage(error?.message || error || "Pi payment failed.")));
            },
          },
        );
      } catch (err) {
        finish(false, err instanceof Error ? err : new Error(String(err)));
      }
    }),
    PAY_TIMEOUT_MS,
    "Timed out waiting for Pi payment. Check Pi Browser prompts and your payment bridge.",
  );
}
