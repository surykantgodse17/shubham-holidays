/**
 * Pi SDK payment URLs that must hit our same-origin bridge.
 * backendURL + "/v2/payments/..." is wrong when backendURL already ends in /v2,
 * and this app never published those paths (Vercel 404).
 */
export function rewritePiPaymentUrl(raw: string): string | null {
  const text = String(raw || "").trim();
  if (!text || text.startsWith("data:") || text.startsWith("blob:")) return null;
  let pathname = text;
  try {
    pathname = new URL(text, "https://shubham-holidays.com").pathname;
  } catch {
    return null;
  }
  const path = pathname.replace(/\/{2,}/g, "/").replace(/\/v2\/v2\/(?=payments\/)/g, "/v2/");
  if (/\/api\/payments\/user_to_app\/?$/.test(path)) return null;
  if (/\/api\/payments\/incomplete\/?$/.test(path)) return null;
  if (/\/payments\/user_to_app\/?$/.test(path)) return "/api/payments/user_to_app";
  if (/\/payments\/incomplete\/?$/.test(path)) return "/api/payments/incomplete";
  return null;
}
