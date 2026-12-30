/** Live USD→INR from open.er-api.com with 24h localStorage cache. Fallback ₹88. */

export const FALLBACK_USD_INR = 88;
export const USD_INR_SOURCE_LABEL = "open.er-api.com";
const CACHE_KEY = "shubham-holidays-usd-inr-rate";
const FX_TABLE_CACHE_KEY = "shubham-holidays-calc-fx-rates";
const CACHE_MS = 24 * 60 * 60 * 1000;
const FX_URL = "https://open.er-api.com/v6/latest/USD";

/** Fiat currencies supported in the Pi GCV Calculator (rates are units per 1 USD). */
export const CALC_FIAT_CODES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CNY",
  "AUD",
  "CAD",
  "CHF",
  "AED",
  "SGD",
  "INR",
] as const;

export type CalcFiatCode = (typeof CALC_FIAT_CODES)[number];

export type CalcFxRates = Record<CalcFiatCode, number>;

type CachedRate = {
  rate: number;
  fetchedAt: number;
};

type CachedFxTable = {
  rates: CalcFxRates;
  fetchedAt: number;
};

let memoryRate: number | null = null;
let inflight: Promise<number> | null = null;

function readCache(): CachedRate | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRate;
    if (!Number.isFinite(parsed.rate) || parsed.rate <= 0) return null;
    if (!Number.isFinite(parsed.fetchedAt)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(rate: number) {
  const entry: CachedRate = { rate, fetchedAt: Date.now() };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* ignore quota */
  }
  memoryRate = rate;
}

function parseFxPayload(data: {
  result?: string;
  rates?: Partial<Record<CalcFiatCode, number>>;
}): CalcFxRates | null {
  if (data?.result !== "success" || !data.rates) return null;
  const next = {} as CalcFxRates;
  for (const code of CALC_FIAT_CODES) {
    const n = code === "USD" ? 1 : Number(data.rates[code]);
    if (!Number.isFinite(n) || n <= 0) return null;
    next[code] = n;
  }
  return next;
}

async function fetchLiveRate(): Promise<number | null> {
  const table = await fetchLiveFxTable();
  return table?.INR ?? null;
}

async function fetchLiveFxTable(): Promise<CalcFxRates | null> {
  try {
    const res = await fetch(FX_URL, { method: "GET" });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string; rates?: Partial<Record<CalcFiatCode, number>> };
    return parseFxPayload(data);
  } catch {
    return null;
  }
}

function readFxTableCache(): CachedFxTable | null {
  try {
    const raw = localStorage.getItem(FX_TABLE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedFxTable;
    if (!parsed?.rates || !Number.isFinite(parsed.fetchedAt)) return null;
    for (const code of CALC_FIAT_CODES) {
      const n = parsed.rates[code];
      if (!Number.isFinite(n) || n <= 0) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeFxTableCache(rates: CalcFxRates) {
  const entry: CachedFxTable = { rates, fetchedAt: Date.now() };
  try {
    localStorage.setItem(FX_TABLE_CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* ignore quota */
  }
  memoryRate = rates.INR;
}

/** Convert a fiat amount (in `code`) to USD using open.er-api units-per-USD rates. */
export function fiatToUsd(amount: number, code: CalcFiatCode, rates: CalcFxRates): number {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (code === "USD") return n;
  const perUsd = rates[code];
  if (!perUsd) return 0;
  return n / perUsd;
}

/** Convert USD to a fiat amount in `code`. */
export function usdToFiat(usd: number, code: CalcFiatCode, rates: CalcFxRates): number {
  const n = Number(usd);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (code === "USD") return n;
  return n * rates[code];
}

/** Resolve USD→INR: memory → fresh cache → live fetch → stale cache → fallback 88. */
export async function loadUsdInrRate(): Promise<number> {
  if (memoryRate != null && memoryRate > 0) return memoryRate;

  const cached = typeof localStorage !== "undefined" ? readCache() : null;
  if (cached && Date.now() - cached.fetchedAt < CACHE_MS) {
    memoryRate = cached.rate;
    return cached.rate;
  }

  if (!inflight) {
    inflight = (async () => {
      const live = await fetchLiveRate();
      if (live != null) {
        writeCache(live);
        return live;
      }
      if (cached) {
        memoryRate = cached.rate;
        return cached.rate;
      }
      memoryRate = FALLBACK_USD_INR;
      return FALLBACK_USD_INR;
    })().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

/**
 * Calculator path: live fetch, then a previously stored real rate.
 * Never invents FALLBACK_USD_INR when the public rate cannot be loaded.
 */
export async function loadUsdInrRateStrict(): Promise<
  { ok: true; rate: number } | { ok: false }
> {
  const fx = await loadCalcFxRatesStrict();
  if (!fx.ok) return { ok: false };
  return { ok: true, rate: fx.rates.INR };
}

/**
 * Calculator FX table: live fetch, then cached table.
 * Never invents rates when the public API cannot be loaded.
 */
export async function loadCalcFxRatesStrict(): Promise<
  { ok: true; rates: CalcFxRates } | { ok: false }
> {
  const live = await fetchLiveFxTable();
  if (live) {
    writeFxTableCache(live);
    writeCache(live.INR);
    return { ok: true, rates: live };
  }

  const cached =
    typeof localStorage !== "undefined" ? readFxTableCache() : null;
  if (cached) {
    memoryRate = cached.rates.INR;
    return { ok: true, rates: cached.rates };
  }

  return { ok: false };
}

/** Sync snapshot for first paint (cache or fallback). */
export function peekUsdInrRate(): number {
  if (memoryRate != null && memoryRate > 0) return memoryRate;
  if (typeof localStorage === "undefined") return FALLBACK_USD_INR;
  const cached = readCache();
  if (cached) {
    memoryRate = cached.rate;
    return cached.rate;
  }
  return FALLBACK_USD_INR;
}
