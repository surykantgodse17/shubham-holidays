/** Live USD→INR from open.er-api.com with 24h localStorage cache. Fallback ₹88. */

export const FALLBACK_USD_INR = 88;
export const USD_INR_SOURCE_LABEL = "open.er-api.com";
const CACHE_KEY = "shubham-holidays-usd-inr-rate";
const CACHE_MS = 24 * 60 * 60 * 1000;
const FX_URL = "https://open.er-api.com/v6/latest/USD";

type CachedRate = {
  rate: number;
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

async function fetchLiveRate(): Promise<number | null> {
  try {
    const res = await fetch(FX_URL, { method: "GET" });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string; rates?: { INR?: number } };
    const inr = Number(data?.rates?.INR);
    if (data?.result !== "success" || !Number.isFinite(inr) || inr <= 0) return null;
    return inr;
  } catch {
    return null;
  }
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
  const live = await fetchLiveRate();
  if (live != null) {
    writeCache(live);
    return { ok: true, rate: live };
  }

  const cached = typeof localStorage !== "undefined" ? readCache() : null;
  if (cached) {
    memoryRate = cached.rate;
    return { ok: true, rate: cached.rate };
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
