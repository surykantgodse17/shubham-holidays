/**
 * One-time Education Fees place read.
 * Runs only on a Vercel preview deploy, and only with the preview header.
 * Customer page loads do not use this path.
 * Never returns or prints the Pay2All token.
 */
import { pay2allBbpsBillers, pay2allConfigured } from "./pay2all.js";

export const EDUCATION_FEES_PLACE_READ_PURPOSE = "education-fees-place-read";
export const EDUCATION_FEES_PLACE_READ_HEADER = "x-education-fees-place-read";
export const EDUCATION_FEES_PLACE_READ_HEADER_VALUE = "one-time";

let cachedRead = null;
let inFlight = null;
let pay2allCalls = 0;

export function educationFeesPlaceReadAllowed({ vercelEnv, headerValue } = {}) {
  return (
    String(vercelEnv || "").trim() === "preview" &&
    String(headerValue || "").trim() === EDUCATION_FEES_PLACE_READ_HEADER_VALUE
  );
}

export function educationFeesPlaceReadCallCount() {
  return pay2allCalls;
}

function keptFieldNames(billers) {
  const names = new Set();
  for (const row of billers) {
    for (const key of Object.keys(row || {})) names.add(key);
  }
  return [...names].sort();
}

function safeReadError() {
  return { ok: false, error: "Place read unavailable." };
}

/**
 * @param {{ fetchImpl?: typeof fetch }} [opts]
 */
export async function readEducationFeesPlacesOnce({ fetchImpl } = {}) {
  if (cachedRead) return { ...cachedRead, cached: true };
  if (inFlight) return inFlight;
  inFlight = (async () => {
    if (!pay2allConfigured()) return safeReadError();
    pay2allCalls += 1;
    try {
      const data = await pay2allBbpsBillers({ category: "education-fees" }, { fetchImpl });
      const billers = Array.isArray(data?.billers) ? data.billers : [];
      if (!data?.ok || !billers.length) return safeReadError();
      cachedRead = {
        ok: true,
        preview: true,
        cached: false,
        category: "education-fees",
        count: billers.length,
        keptFields: keptFieldNames(billers),
        billers,
      };
      return cachedRead;
    } catch {
      return safeReadError();
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** Test helper. Does not call Pay2All. */
export function resetEducationFeesPlaceReadForTests() {
  cachedRead = null;
  inFlight = null;
  pay2allCalls = 0;
}
