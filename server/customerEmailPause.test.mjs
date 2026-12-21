import assert from "node:assert/strict";
import test from "node:test";
import { saveConfirmedBooking, loadBookingByBookingId } from "./bookings.js";
import { createRechargeOrder, getRechargeOrderPublic } from "./rechargeOrders.js";

const MAIL_ENV = [
  "RESEND_API_KEY",
  "RECHARGE_NOTIFY_EMAIL",
  "RECHARGE_NOTIFY_WHATSAPP_TO",
  "DATABASE_URL",
];

async function withMailEnv(overrides, fn) {
  const prev = new Map();
  for (const key of MAIL_ENV) {
    prev.set(key, process.env[key]);
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value == null || value === "") delete process.env[key];
    else process.env[key] = value;
  }
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("mail tests must not use the network");
  };
  try {
    return await fn();
  } finally {
    globalThis.fetch = prevFetch;
    for (const [key, value] of prev) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function installFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const call = {
      url: String(url),
      method: opts.method || "GET",
      body: opts.body,
      headers: opts.headers || {},
    };
    calls.push(call);
    if (call.url !== "https://api.resend.com/emails") {
      throw new Error("unexpected mail host");
    }
    const res = await handler(call);
    const status = res.status;
    return {
      status,
      ok: status >= 200 && status < 300,
      statusText: res.statusText || "",
      text: async () => res.body ?? "",
    };
  };
  return calls;
}

const readyEnv = {
  RECHARGE_NOTIFY_EMAIL: "admin@example.com",
  RESEND_API_KEY: "mail-test-key",
};

function assertAdminOnly(calls) {
  assert.ok(calls.length > 0);
  for (const call of calls) {
    const body = JSON.parse(call.body);
    assert.deepEqual(body.to, ["admin@example.com"]);
    assert.equal(body.to.includes("guest@example.com"), false);
  }
}

test("recharge, DTH, bill, and FASTag orders still succeed when customer mail is skipped", async () => {
  await withMailEnv(readyEnv, async () => {
    const calls = installFetch(async () => ({
      status: 200,
      body: JSON.stringify({ id: "order-mail-1" }),
    }));

    const orders = [
      {
        serviceType: "mobile",
        mobile: "9876543210",
        company: "Jio",
        circle: "Maharashtra",
        amountInr: 199,
        paymentMethod: "Pi",
        customerEmail: "guest@example.com",
      },
      {
        serviceType: "dth",
        subscriberId: "12345678",
        company: "Tata Play",
        customerMobile: "9876543210",
        amountInr: 350,
        paymentMethod: "Pi",
        customerEmail: "guest@example.com",
      },
      {
        serviceType: "bill",
        bbpsCategory: "electricity",
        bbpsBillerId: "MSEB00000",
        company: "MSEB",
        bbpsReferenceId: "REF-BILL-1",
        bbpsParams: { consumer: "9988776655" },
        customerMobile: "9876543210",
        amountInr: 1200,
        paymentMethod: "Pi",
        customerEmail: "guest@example.com",
      },
      {
        serviceType: "fastag",
        bbpsBillerId: "HDFCFASTAG",
        company: "HDFC Bank FASTag",
        bbpsReferenceId: "REF-FAST-1",
        bbpsParams: { vehicle: "MH12AB1234" },
        customerMobile: "9876543210",
        amountInr: 500,
        paymentMethod: "Pi",
        customerEmail: "guest@example.com",
      },
    ];

    for (const input of orders) {
      const created = await createRechargeOrder(input);
      assert.equal(created.order.status, "PENDING");
      assert.equal(created.order.customerEmail, "guest@example.com");
      assert.ok(created.order.orderNo >= 1001);
      assert.equal(created.notify.adminEmailSent, true);
      assert.equal(created.notify.customerEmailSent, false);
      assert.equal(created.notify.error, "");
      const loaded = await getRechargeOrderPublic(created.order.orderNo);
      assert.equal(loaded.status, "PENDING");
      assert.equal(loaded.orderNo, created.order.orderNo);
    }

    assert.equal(calls.length, 4);
    assertAdminOnly(calls);
  });
});

test("a confirmed booking still succeeds when customer mail is skipped", async () => {
  await withMailEnv(readyEnv, async () => {
    const calls = installFetch(async () => ({
      status: 200,
      body: JSON.stringify({ id: "book-mail-1" }),
    }));
    const bookingId = `SH-PAUSE-${Date.now().toString(36).toUpperCase()}`;
    const saved = await saveConfirmedBooking({
      bookingId,
      paymentId: `pay-${bookingId}`,
      txid: `tx-${bookingId}`,
      piUid: "pi-test-user",
      order: {
        kind: "flight",
        productId: "fl-test",
        title: "Mumbai to Delhi",
        amountInr: 5000,
        amountPi: 0.01,
        guests: 1,
        nights: 1,
      },
      guestName: "Asha",
      email: "guest@example.com",
      title: "Mumbai to Delhi",
      subtitle: "6E 123",
      meta: { phone: "9000000000" },
      status: "confirmed",
    });
    assert.equal(saved.duplicate, false);
    assert.equal(saved.status, "confirmed");
    const loaded = await loadBookingByBookingId(bookingId);
    assert.equal(String(loaded.status).toLowerCase(), "confirmed");
    assert.equal(loaded.email, "guest@example.com");
    assert.equal(calls.length, 1);
    assertAdminOnly(calls);
  });
});

test("an order still succeeds if notify throws while customer mail is paused", async () => {
  await withMailEnv(readyEnv, async () => {
    installFetch(async () => {
      throw new Error("provider down");
    });
    const created = await createRechargeOrder({
      serviceType: "mobile",
      mobile: "9123456780",
      company: "Airtel",
      circle: "Delhi",
      amountInr: 149,
      paymentMethod: "Pi",
      customerEmail: "guest@example.com",
    });
    assert.equal(created.order.status, "PENDING");
    assert.equal(created.order.mobile, "9123456780");
    const loaded = await getRechargeOrderPublic(created.order.orderNo);
    assert.equal(loaded.status, "PENDING");
  });
});
