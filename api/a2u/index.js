/**
 * Folded A2U status/claim/resolve into one serverless function so Testnet 02
 * can add flight-orders without exceeding Vercel Hobby's 12-function limit.
 */
import { claimA2uPayout, getA2uStatus, resolveIncompleteA2u } from "../../server/a2u.js";
import { requirePiCaller } from "../../server/payments.js";
import { BODY_MAX_DEFAULT, readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  rateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
} from "../../server/security.js";

function a2uAction(url) {
  const path = url.pathname || "";
  if (path.endsWith("/claim") || path.includes("/claim")) return "claim";
  if (path.endsWith("/resolve") || path.includes("/resolve")) return "resolve";
  return "status";
}

export async function GET(request) {
  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  try {
    const data = await getA2uStatus();
    return Response.json({ ok: true, ...data });
  } catch (err) {
    const status = err?.status || 500;
    return Response.json(
      { ok: false, error: status === 503 ? err.message : "Could not load A2U status." },
      { status },
    );
  }
}

export async function POST(request) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;
  const csrfBlocked = requireCsrfWeb(request, browser.browserId);
  if (csrfBlocked) return csrfBlocked;

  const url = new URL(request.url);
  const action = a2uAction(url);

  try {
    const bodyRead = await readWebBodyLimited(request, BODY_MAX_DEFAULT);
    if (!bodyRead.ok) return bodyRead.response;

    if (action === "claim") {
      const caller = await requirePiCaller(
        request.headers.get("authorization"),
        request.headers.get("host") || "",
      );
      const data = await claimA2uPayout(caller);
      return Response.json(data);
    }

    if (action === "resolve") {
      const data = await resolveIncompleteA2u();
      return Response.json(data);
    }

    return Response.json({ ok: false, error: "Method not allowed." }, { status: 405 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
    }
    const status = err?.status || 500;
    const pass =
      status === 401 ||
      status === 400 ||
      status === 402 ||
      status === 403 ||
      status === 409 ||
      status === 502 ||
      status === 503;
    const fallback =
      action === "claim" ? "A2U payout failed." : "Could not resolve incomplete A2U payments.";
    const safe = pass && err?.message ? err.message : fallback;
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export default async function handler(req, res) {
  const pathOnly = String(req.url || "").split("?")[0] || "";
  let action = "status";
  if (pathOnly.endsWith("/claim") || pathOnly.includes("/claim")) action = "claim";
  else if (pathOnly.endsWith("/resolve") || pathOnly.includes("/resolve")) action = "resolve";

  const url = `http://${req.headers.host || "localhost"}/api/a2u/${action}`;

  if (req.method === "GET") {
    if (action !== "status") {
      res.status(405).json({ ok: false, error: "Method not allowed." });
      return;
    }
    const request = new Request(url, { method: "GET", headers: req.headers });
    const response = await GET(request);
    const body = await response.text();
    res.status(response.status).setHeader("Content-Type", "application/json").send(body);
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }

  const bodyRead = await readNodeBodyLimited(req, BODY_MAX_DEFAULT);
  if (!bodyRead.ok) {
    res.status(bodyRead.status).json({ ok: false, error: bodyRead.error });
    return;
  }
  const request = new Request(url, {
    method: "POST",
    headers: req.headers,
    body: bodyRead.raw.toString("utf8") || "{}",
  });
  const response = await POST(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
