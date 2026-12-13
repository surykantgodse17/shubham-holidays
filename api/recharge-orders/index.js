import {
  completeRechargeOrderAdmin,
  createRechargeOrder,
  getRechargeOrderPublic,
  listRechargeOrdersAdmin,
  RECHARGE_SCREENSHOT_MAX_BYTES,
  requireRechargeAdmin,
} from "../../server/rechargeOrders.js";
import { notifyAdminNewOrder, rechargeNotifyEnvStatus } from "../../server/rechargeNotify.js";
import { savePendingClientBooking } from "../../server/bookings.js";
import { requirePiCaller } from "../../server/payments.js";
import {
  pay2allBbpsBillerDetails,
  pay2allBbpsBillers,
  pay2allBbpsCategories,
  pay2allBbpsFetch,
  pay2allBbpsMenu,
} from "../../server/pay2all.js";
import { readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  rateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
  sameAppOriginWeb,
} from "../../server/security.js";

const BODY_MAX_CREATE = 64 * 1024;
const BODY_MAX_COMPLETE = Math.ceil(RECHARGE_SCREENSHOT_MAX_BYTES * 1.4) + 8192;

/** Neutralize internal provider/test wording before returning errors to the customer UI. */
function customerSafeError(raw, fallback = "Service temporarily unavailable, please try again.") {
  const msg = String(raw || "").trim();
  if (!msg) return fallback;
  if (
    /pay2all|uat\b|mock|testnet|wallet debit blocked|not live utility settlement|test only/i.test(
      msg,
    )
  ) {
    return fallback;
  }
  return msg.slice(0, 240);
}

async function handleBbpsGet(purpose, url) {
  try {
    if (purpose === "bbps-categories") {
      const data = await pay2allBbpsCategories();
      return Response.json(
        data.ok
          ? data
          : {
              ok: false,
              blocked: true,
              categories: [],
              error: customerSafeError(data.message, "Categories unavailable."),
            },
      );
    }
    if (purpose === "bbps-menu") {
      const data = await pay2allBbpsMenu({ includeFastag: true });
      if (!data.ok) {
        return Response.json({
          ...data,
          error: customerSafeError(data.error || data.message || data.blockReason),
          message: customerSafeError(data.message, "Bill payment menu unavailable."),
          blockReason: customerSafeError(data.blockReason),
        });
      }
      return Response.json(data);
    }
    if (purpose === "bbps-billers") {
      const category =
        url.searchParams.get("category") ||
        url.searchParams.get("slug") ||
        url.searchParams.get("billerSlug") ||
        "";
      const data = await pay2allBbpsBillers({ category });
      return Response.json(
        data.ok
          ? data
          : {
              ok: false,
              billers: [],
              error: customerSafeError(data.message, "Billers unavailable."),
              category,
            },
      );
    }
    // bbps-biller
    const billerId =
      url.searchParams.get("biller_id") ||
      url.searchParams.get("billerId") ||
      url.searchParams.get("id") ||
      "";
    const data = await pay2allBbpsBillerDetails({ billerId });
    return Response.json(
      data.ok
        ? data
        : {
            ok: false,
            error: customerSafeError(data.message || data.error, "Biller details unavailable."),
          },
    );
  } catch (err) {
    const httpStatus = Number(err?.httpStatus || err?.status || 0);
    const status =
      httpStatus === 400 || httpStatus === 401 || httpStatus === 403
        ? httpStatus
        : httpStatus === 503
          ? 503
          : 200;
    return Response.json(
      {
        ok: false,
        blocked: httpStatus === 403 || httpStatus === 401,
        error: customerSafeError(err?.message),
        categories: [],
        billers: [],
      },
      { status: status === 403 || status === 401 || status === 503 ? status : 200 },
    );
  }
}

export async function GET(request) {
  const url = new URL(request.url);
  const admin = url.searchParams.get("admin") === "1";
  const purpose = String(url.searchParams.get("purpose") || "")
    .trim()
    .toLowerCase();

  // Testnet: no Plan Lookup, no customer-facing wallet.
  if (purpose === "plans" || purpose === "circles" || purpose === "wallet") {
    return Response.json(
      { ok: false, error: "Service temporarily unavailable, please try again." },
      { status: 404 },
    );
  }

  if (admin) {
    const limited = await paymentRateLimitWeb(request);
    if (limited) return limited;
    const forbidden = requireAppOriginWeb(request);
    if (forbidden) return forbidden;
    const browser = requireBrowserSessionWeb(request);
    if (browser.error) return browser.error;
    try {
      requireRechargeAdmin(request.headers.get("x-admin-key") || request.headers.get("authorization"));
      const data = await listRechargeOrdersAdmin();
      return Response.json({ ok: true, ...data, env: rechargeNotifyEnvStatus() });
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 401 || status === 403 || status === 503 ? err.message : "Could not list orders.";
      return Response.json({ ok: false, error: safe }, { status });
    }
  }

  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const originBlocked = sameAppOriginWeb(request);
  if (originBlocked) return originBlocked;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  // Folded BBPS directory into recharge-orders (Hobby 12-function limit). No plans.
  if (
    purpose === "bbps-categories" ||
    purpose === "bbps-menu" ||
    purpose === "bbps-billers" ||
    purpose === "bbps-biller"
  ) {
    return handleBbpsGet(purpose, url);
  }

  try {
    const orderNo = url.searchParams.get("orderNo") || url.searchParams.get("id") || "";
    const order = await getRechargeOrderPublic(orderNo);
    return Response.json({ ok: true, order });
  } catch (err) {
    const status = err?.status || 500;
    const safe =
      status === 400 || status === 404 ? err.message : "Could not look up order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export async function POST(request) {
  const url = new URL(request.url);
  const isCompletePath = url.pathname.endsWith("/complete");

  const limited = await paymentRateLimitWeb(request);
  if (limited) return limited;
  const forbidden = requireAppOriginWeb(request);
  if (forbidden) return forbidden;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;
  const csrfBlocked = requireCsrfWeb(request, browser.browserId);
  if (csrfBlocked) return csrfBlocked;

  try {
    const bodyRead = await readWebBodyLimited(request, BODY_MAX_COMPLETE);
    if (!bodyRead.ok) return bodyRead.response;
    const body = bodyRead.text ? JSON.parse(bodyRead.text) : {};

    if (isCompletePath || body.purpose === "complete") {
      requireRechargeAdmin(request.headers.get("x-admin-key") || request.headers.get("authorization"));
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
    }

    // BBPS bill fetch — read-only / static mock on Testnet (no wallet debit).
    if (body.purpose === "bbps-fetch") {
      try {
        const data = await pay2allBbpsFetch({
          billerId: body.billerId || body.biller_id,
          params: body.params,
          mobileNumber: body.mobileNumber || body.mobile_number || body.mobile,
        });
        return Response.json(
          data.ok
            ? data
            : { ok: false, error: customerSafeError(data.message, "Bill fetch failed.") },
        );
      } catch (err) {
        const httpStatus = Number(err?.httpStatus || err?.status || 0);
        const status =
          httpStatus === 400 || httpStatus === 401 || httpStatus === 403
            ? httpStatus
            : httpStatus === 503
              ? 503
              : 200;
        return Response.json(
          {
            ok: false,
            blocked: httpStatus === 403 || httpStatus === 401,
            error: customerSafeError(err?.message, "Bill fetch failed."),
          },
          { status: status === 200 ? 200 : status },
        );
      }
    }

    // Folded former /api/admin-notify/order — stay within Vercel Hobby 12-function limit
    if (body.purpose === "admin-notify") {
      const kind = body.bookingType || body.kind || body.serviceType || "";
      let notifyPiUid = String(body.piUid || "").trim();
      const notifyAuth = request.headers.get("authorization") || "";
      if (!notifyPiUid && /^Bearer\s+/i.test(notifyAuth)) {
        try {
          const caller = await requirePiCaller(notifyAuth, request.headers.get("host") || "");
          notifyPiUid = caller.uid || "";
        } catch {
          /* optional */
        }
      }
      const result = await notifyAdminNewOrder({
        bookingType: kind,
        kind,
        bookingId: body.bookingId,
        orderId: body.orderId || body.bookingId,
        customerName: body.customerName || body.guestName,
        customerEmail: body.customerEmail || body.email,
        paymentMethod: body.paymentMethod,
        amountInr: body.amountInr ?? body.amount,
        amountPi: body.amountPi,
        amountUsd: body.amountUsd,
        mobile: body.mobile || body.phone,
        company: body.company,
        details: body.details || body.title,
        status: body.status || "pending",
        notifyCustomer: body.notifyCustomer !== false,
      });
      let persisted = null;
      try {
        persisted = await savePendingClientBooking({
          bookingId: body.orderId || body.bookingId,
          kind,
          productId: body.productId,
          title: body.title || body.details,
          subtitle: body.subtitle,
          guestName: body.customerName || body.guestName,
          email: body.customerEmail || body.email,
          amountInr: body.amountInr ?? body.amount,
          amountPi: body.amountPi,
          amountUsd: body.amountUsd,
          guests: body.guests,
          nights: body.nights,
          paymentMethod: body.paymentMethod || "Pi",
          status: body.status || "pending",
          details: body.details,
          piUid: notifyPiUid,
          meta: {
            phone: body.mobile || body.phone || "",
            mobile: body.mobile || body.phone || "",
          },
        });
      } catch {
        persisted = { error: true };
      }
      return Response.json({ ok: true, ...result, persisted, env: rechargeNotifyEnvStatus() });
    }

    let piUid = String(body.piUid || "").trim();
    const auth = request.headers.get("authorization") || "";
    if (!piUid && /^Bearer\s+/i.test(auth)) {
      try {
        const caller = await requirePiCaller(auth, request.headers.get("host") || "");
        piUid = caller.uid || "";
      } catch {
        /* sandbox / demo create without Pi token is allowed */
      }
    }

    const result = await createRechargeOrder({
      serviceType: body.serviceType || body.type,
      mobile: body.mobile,
      subscriberId: body.subscriberId || body.number,
      company: body.company || body.billerName,
      circle: body.circle,
      customerMobile: body.customerMobile,
      amountInr: body.amountInr ?? body.amount,
      paymentMethod: body.paymentMethod,
      piPaymentId: body.piPaymentId,
      piTxid: body.piTxid,
      customerEmail: body.customerEmail || body.email,
      piUid,
      bbpsCategory: body.bbpsCategory || body.category,
      bbpsBillerId: body.bbpsBillerId || body.billerId,
      bbpsReferenceId: body.bbpsReferenceId || body.referenceId,
      bbpsParams: body.bbpsParams || body.params,
      bbpsFetchAmount: body.bbpsFetchAmount || body.fetchAmount,
      bbpsCustomerName: body.bbpsCustomerName || body.customerName,
      bbpsBillNumber: body.bbpsBillNumber || body.billNumber,
      bbpsDueDate: body.bbpsDueDate || body.dueDate,
      bbpsPaymentBy: body.bbpsPaymentBy || body.paymentBy,
      billerName: body.billerName,
    });
    return Response.json({ ok: true, ...result });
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
        : "Could not process recharge order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export default async function handler(req, res) {
  const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  const pathOnly = String(req.url || "").split("?")[0] || "";
  const isComplete = pathOnly.endsWith("/complete");
  const url = `http://${req.headers.host || "localhost"}/api/recharge-orders${isComplete ? "/complete" : ""}${qs}`;

  if (req.method === "GET") {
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

  const bodyRead = await readNodeBodyLimited(req, BODY_MAX_COMPLETE);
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
