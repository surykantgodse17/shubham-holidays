import { approvePayment } from "../../server/payments.js";
import {
  createUserToAppPayment,
  customerPaymentError,
  readIncompletePayment,
} from "../../server/piUserPayments.js";
import { BODY_MAX_DEFAULT, readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
} from "../../server/security.js";

const START_FAILED = "We couldn't start the Pi payment. Please try again.";

function paymentOp(request) {
  const url = new URL(request.url);
  const op = url.searchParams.get("op");
  if (op === "incomplete" || op === "user_to_app") return op;
  const blob = [
    url.pathname,
    request.headers.get("x-forwarded-uri") || "",
    request.headers.get("x-original-uri") || "",
    request.headers.get("x-vercel-original-url") || "",
  ].join(" ");
  if (blob.includes("user_to_app")) return "user_to_app";
  if (blob.includes("incomplete")) return "incomplete";
  return "";
}

async function guard(request) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;
  const csrfBlocked = requireCsrfWeb(request, browser.browserId);
  if (csrfBlocked) return csrfBlocked;
  return null;
}

function jsonError(err, fallback) {
  const mapped = customerPaymentError(err, fallback);
  const status = mapped.status === 404 ? 502 : mapped.status;
  return Response.json({ ok: false, error: mapped.message }, { status });
}

export async function GET(request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  if (paymentOp(request) !== "incomplete") {
    return Response.json({ ok: false, error: "Method not allowed." }, { status: 405 });
  }
  try {
    const data = await readIncompletePayment(request.headers.get("authorization"));
    return Response.json(data);
  } catch (err) {
    return jsonError(err, START_FAILED);
  }
}

export async function POST(request) {
  const blocked = await guard(request);
  if (blocked) return blocked;

  try {
    const bodyRead = await readWebBodyLimited(request, BODY_MAX_DEFAULT);
    if (!bodyRead.ok) return bodyRead.response;
    const raw = bodyRead.text || "";
    const body = raw ? JSON.parse(raw) : {};
    const op = paymentOp(request);
    if (op === "incomplete") {
      const data = await readIncompletePayment(request.headers.get("authorization"));
      return Response.json(data);
    }
    if (op === "user_to_app") {
      const data = await createUserToAppPayment(request.headers.get("authorization"), raw || "{}");
      return Response.json(data);
    }
    const data = await approvePayment(
      body.paymentId,
      request.headers.get("authorization"),
      body.orderToken,
      request.headers.get("host") || "",
    );
    return Response.json({ ok: true, data });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
    }
    const op = paymentOp(request);
    const fallback = op === "user_to_app" || op === "incomplete" ? START_FAILED : "Payment approval failed.";
    return jsonError(err, fallback);
  }
}

export default async function handler(req, res) {
  const method = req.method || "GET";
  if (method !== "POST" && method !== "GET") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }
  let raw = "";
  if (method === "POST") {
    const bodyRead = await readNodeBodyLimited(req, BODY_MAX_DEFAULT);
    if (!bodyRead.ok) {
      res.status(bodyRead.status).json({ ok: false, error: bodyRead.error });
      return;
    }
    raw = bodyRead.raw.toString("utf8") || "{}";
  }
  const url = `http://${req.headers.host || "localhost"}${req.url || "/"}`;
  const request = new Request(url, {
    method,
    headers: req.headers,
    body: method === "POST" ? raw : undefined,
  });
  const response = method === "GET" ? await GET(request) : await POST(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
