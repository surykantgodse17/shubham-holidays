const START_FAILED = "We couldn't start the Pi payment. Please try again.";

/** Customer copy. Never surface axios, HTTP status codes, or supplier names. */
export function friendlyPaymentMessage(error: unknown): string {
  const raw =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return START_FAILED;
  if (
    /request failed with status code/i.test(text) ||
    /\bstatus code\b/i.test(text) ||
    /\b(pay\s*2\s*all|pay2all|axios|not found|invalid_token|missing_authorization)\b/i.test(text) ||
    /\b[45]\d{2}\b/.test(text)
  ) {
    return START_FAILED;
  }
  return text;
}
