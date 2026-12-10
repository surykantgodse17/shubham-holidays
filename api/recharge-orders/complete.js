import {
  completeRechargeOrderAdmin,
  RECHARGE_SCREENSHOT_MAX_BYTES,
  requireRechargeAdmin,
} from "../../server/rechargeOrders.js";
import { readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
} from "../../server/security.js";

const BODY_MAX = Math.ceil(RECHARGE_SCREENSHOT_MAX_BYTES * 1.4) + 8192;

export async function POST(request) {
  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;
  const csrfBlocked = requireCsrfWeb(request, browser.browserId);
  if (csrfBlocked) return csrfBlocked;

  try {
    requireRechargeAdmin(request.headers.get("x-admin-key") || request.headers.get("authorization"));
    const bodyRead = await readWebBodyLimited(request, BODY_MAX);
    if (!bodyRead.ok) return bodyRead.response;
    const body = bodyRead.text ? JSON.parse(bodyRead.text) : {};
    const order = await completeRechargeOrderAdmin({
      orderNo: body.orderNo ?? body.order_no ?? body.id,
      status: body.status,
      action: body.action,
      transactionId: body.transactionId ?? body.txnId,
      screenshotBase64: body.screenshotBase64 || body.screenshot || body.data,
      screenshotFilename: body.screenshotFilename || body.filename,
      screenshotContentType: body.screenshotContentType || body.contentType,
    });
    return Response.json({ ok: true, order });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
    }
    const status = err?.status || 500;
    const safe =
      status === 400 ||
      status === 401 ||
      status === 403 ||
      status === 404 ||
      status === 409 ||
      status === 413 ||
      status === 503
        ? err.message
        : "Could not update order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }
  const bodyRead = await readNodeBodyLimited(req, BODY_MAX);
  if (!bodyRead.ok) {
    res.status(bodyRead.status).json({ ok: false, error: bodyRead.error });
    return;
  }
  const url = `http://${req.headers.host || "localhost"}/api/recharge-orders/complete`;
  const request = new Request(url, {
    method: "POST",
    headers: req.headers,
    body: bodyRead.raw.toString("utf8") || "{}",
  });
  const response = await POST(request);
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
