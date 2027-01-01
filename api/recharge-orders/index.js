import {
  createRechargeOrder,
  getAdminWalletDashboard,
  getRechargeOrderPublic,
  listRechargeOrdersAdmin,
  requireRechargeAdmin,
} from "../../server/rechargeOrders.js";
import { notifyAdminNewOrder, rechargeNotifyEnvStatus } from "../../server/rechargeNotify.js";
import { savePendingClientBooking } from "../../server/bookings.js";
import {
  pay2allBbpsBillerDetails,
  pay2allBbpsBillers,
  pay2allBbpsCategories,
  pay2allBbpsFetch,
  pay2allBbpsMenu,
  pay2allConfigured,
  pay2allFetchCircles,
  pay2allFetchPlans,
} from "../../server/pay2all.js";
import {
  dummyBbpsFetchResult,
  shouldSkipPay2allBillNetwork,
  testModeBbpsGet,
} from "../../server/billPaymentTestMode.js";
import { readNodeBodyLimited, readWebBodyLimited } from "../../server/httpBody.js";
import {
  paymentRateLimitWeb,
  rateLimitWeb,
  requireAppOriginWeb,
  requireBrowserSessionWeb,
  requireCsrfWeb,
  sameAppOriginWeb,
} from "../../server/security.js";

const BODY_MAX = 64 * 1024;

/** Neutralize internal provider/test wording before returning errors to the customer UI. */
function customerSafeError(raw, fallback = "Service temporarily unavailable, please try again.") {
  const msg = String(raw || "").trim();
  if (!msg) return fallback;
  if (
    /pay\s*2\s*all|pay2all|uat\b|mock|testnet|wallet debit blocked|not live utility settlement|test only/i.test(
      msg,
    )
  ) {
    return fallback;
  }
  return msg.slice(0, 240);
}

async function handlePlansGet(url) {
  if (!pay2allConfigured()) {
    return Response.json(
      { ok: false, plans: [], categories: [], error: "Plans unavailable." },
      { status: 200 },
    );
  }
  try {
    const data = await pay2allFetchPlans({
      providerId: url.searchParams.get("provider_id") || url.searchParams.get("providerId"),
      circleId: url.searchParams.get("circle_id") || url.searchParams.get("circleId"),
      planType: url.searchParams.get("plan_type") || url.searchParams.get("planType"),
    });
    // Fail soft for the UI — hide plans, keep manual amount entry.
    if (!data.ok) {
      return Response.json({
        ok: false,
        plans: [],
        categories: [],
        error: customerSafeError(data.message, "Plans unavailable."),
      });
    }
    return Response.json(data);
  } catch (err) {
    const status = Number(err?.status || err?.httpStatus || 0);
    if (status === 400) {
      return Response.json(
        {
          ok: false,
          plans: [],
          categories: [],
          error: customerSafeError(err.message, "Invalid plan request."),
        },
        { status: 400 },
      );
    }
    return Response.json({
      ok: false,
      plans: [],
      categories: [],
      error: "Plans unavailable.",
    });
  }
}

async function handleCirclesGet() {
  if (!pay2allConfigured()) {
    return Response.json({ ok: false, circles: [], error: "Circles unavailable." }, { status: 200 });
  }
  try {
    const data = await pay2allFetchCircles();
    if (!data.ok) {
      return Response.json({
        ok: false,
        circles: [],
        error: customerSafeError(data.message, "Circles unavailable."),
      });
    }
    return Response.json(data);
  } catch {
    return Response.json({ ok: false, circles: [], error: "Circles unavailable." });
  }
}

export async function GET(request) {
  const url = new URL(request.url);
  const admin = url.searchParams.get("admin") === "1";
  const purpose = String(url.searchParams.get("purpose") || "")
    .trim()
    .toLowerCase();

  if (admin) {
    const limited = await paymentRateLimitWeb(request);
    if (limited) return limited;
    const forbidden = requireAppOriginWeb(request);
    if (forbidden) return forbidden;
    const browser = requireBrowserSessionWeb(request);
    if (browser.error) return browser.error;
    try {
      requireRechargeAdmin(request.headers.get("x-admin-key") || request.headers.get("authorization"));
      // Admin Wallet — folded into recharge-orders (Hobby 12-fn limit). Requires admin key.
      if (purpose === "wallet") {
        const data = await getAdminWalletDashboard();
        return Response.json(
          { ok: true, ...data },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      const data = await listRechargeOrdersAdmin();
      return Response.json(
        { ok: true, ...data, env: rechargeNotifyEnvStatus() },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch (err) {
      const status = err?.status || 500;
      const safe =
        status === 401 || status === 403 || status === 503 ? err.message : "Could not list orders.";
      return Response.json({ ok: false, error: safe }, { status });
    }
  }

  // Wallet is admin-only — never serve without admin=1 + key (handled above).
  if (purpose === "wallet") {
    return Response.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }

  if (purpose === "education-fees-place-read") {
    const {
      EDUCATION_FEES_PLACE_READ_HEADER,
      educationFeesPlaceReadAllowed,
      readEducationFeesPlacesOnce,
    } = await import("../../server/educationFeesPlaceRead.js");
    if (
      !educationFeesPlaceReadAllowed({
        vercelEnv: process.env.VERCEL_ENV,
        headerValue: request.headers.get(EDUCATION_FEES_PLACE_READ_HEADER),
      })
    ) {
      return Response.json({ ok: false, error: "Forbidden." }, { status: 403 });
    }
    const limitedPlaceRead = await rateLimitWeb(request);
    if (limitedPlaceRead) return limitedPlaceRead;
    const data = await readEducationFeesPlacesOnce();
    return Response.json(data, {
      status: data.ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const limited = await rateLimitWeb(request);
  if (limited) return limited;
  const originBlocked = sameAppOriginWeb(request);
  if (originBlocked) return originBlocked;
  const browser = requireBrowserSessionWeb(request);
  if (browser.error) return browser.error;

  // Folded Plan Lookup + BBPS directory into recharge-orders (Hobby 12-function limit).
  if (purpose === "plans") {
    return handlePlansGet(url);
  }
  if (purpose === "circles") {
    return handleCirclesGet();
  }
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

async function handleBbpsGet(purpose, url) {
  const pay2allOn = pay2allConfigured();
  const category =
    url.searchParams.get("category") ||
    url.searchParams.get("slug") ||
    url.searchParams.get("billerSlug") ||
    "";
  const billerId =
    url.searchParams.get("biller_id") ||
    url.searchParams.get("billerId") ||
    url.searchParams.get("id") ||
    "";
  if (purpose === "bbps-billers") {
    const { isEducationFeesCategory, storedEducationFeesBillers } = await import(
      "../../server/educationFeesBillers.js"
    );
    if (isEducationFeesCategory(category)) {
      return Response.json(storedEducationFeesBillers());
    }
  }
  if (purpose === "bbps-biller") {
    const {
      isEducationFeesCategory,
      isStoredEducationFeesBiller,
      storedEducationFeesBillerDetails,
    } = await import("../../server/educationFeesBillers.js");
    if (isEducationFeesCategory(category) || isStoredEducationFeesBiller(billerId)) {
      return Response.json(storedEducationFeesBillerDetails(billerId));
    }
  }
  const testCatalog = testModeBbpsGet(purpose, { category, billerId, pay2allOn });
  if (testCatalog) {
    return Response.json(testCatalog);
  }
  if (!pay2allOn) {
    return Response.json(
      {
        ok: false,
        blocked: true,
        error: "Bill payment unavailable.",
        categories: [],
        billers: [],
      },
      { status: 200 },
    );
  }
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
    const status = httpStatus === 403 || httpStatus === 401 ? httpStatus : 200;
    return Response.json(
      {
        ok: false,
        blocked: httpStatus === 403 || httpStatus === 401,
        error: customerSafeError(err?.message),
        categories: [],
        billers: [],
      },
      { status: status === 403 || status === 401 ? status : 200 },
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

  try {
    const bodyRead = await readWebBodyLimited(request, BODY_MAX);
    if (!bodyRead.ok) return bodyRead.response;
    const body = bodyRead.text ? JSON.parse(bodyRead.text) : {};

    // BBPS bill fetch — read-only (no wallet debit). Folded for Hobby 12-fn limit.
    if (body.purpose === "bbps-fetch") {
      if (
        shouldSkipPay2allBillNetwork({
          serviceType: body.serviceType,
          category: body.category || body.bbpsCategory,
        })
      ) {
        return Response.json(dummyBbpsFetchResult());
      }
      if (!pay2allConfigured()) {
        return Response.json(
          { ok: false, blocked: true, error: "Bill fetch unavailable." },
          { status: 200 },
        );
      }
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
      // Persist hotel/flight/listing pending bookings for admin lists (fail-soft).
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
      status === 400 || status === 401 || status === 403 || status === 503
        ? err.message
        : "Could not create recharge order.";
    return Response.json({ ok: false, error: safe }, { status });
  }
}

export default async function handler(req, res) {
  const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  const url = `http://${req.headers.host || "localhost"}/api/recharge-orders${qs}`;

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

  const bodyRead = await readNodeBodyLimited(req, BODY_MAX);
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
