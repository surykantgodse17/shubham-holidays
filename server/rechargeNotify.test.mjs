import assert from "node:assert/strict";
import test from "node:test";
import {
  notifyAdminNewOrder,
  notifyNewRechargeOrder,
  notifyRechargeStatus,
  rechargeNotifyEnvStatus,
} from "./rechargeNotify.js";

const MAIL_ENV = [
  "BREVO_API_KEY",
  "BREVO_FROM",
  "BREVO_SENDER_EMAIL",
  "BREVO_SENDER_NAME",
  "RESEND_API_KEY",
  "RESEND_FROM",
  "RECHARGE_NOTIFY_EMAIL",
  "RECHARGE_NOTIFY_WHATSAPP_TO",
  "WHATSAPP_API_URL",
  "WHATSAPP_API_TOKEN",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_WHATSAPP_FROM",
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
    if (call.url.includes("resend.com") || !call.url.startsWith("https://api.brevo.com/")) {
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
  BREVO_API_KEY: "mail-test-key",
};

const EXPECTED_SENDER_EMAIL = "booking@shubham-holidays.com";
const EXPECTED_SENDER_NAME = "SHUBHAM HOLIDAYS";
const EXPECTED_REPLY_TO = "shubhamholidays01@gmail.com";

function assertFixedSender(body) {
  assert.equal(body.sender.email, EXPECTED_SENDER_EMAIL);
  assert.equal(body.sender.name, EXPECTED_SENDER_NAME);
  assert.equal(body.replyTo.email, EXPECTED_REPLY_TO);
}

function flightPayload() {
  return {
    bookingType: "flight",
    kind: "flight",
    bookingId: "SHFL123",
    orderId: "SHFL123",
    customerName: "Asha",
    customerEmail: "asha@example.com",
    mobile: "9000000000",
    paymentMethod: "Pi",
    amountInr: 5000,
    amountPi: 0.01,
    details: "Mumbai to Delhi",
    status: "pending",
  };
}

const flightCustomerText = [
  "Shubham Holidays — Flights update",
  "Booking type: Flights",
  "Order / Booking ID: SHFL123",
  "Name: Asha",
  "Mobile: 9000000000",
  "Details: Mumbai to Delhi",
  "Amount: ₹5000 / 0.01 π",
  "Payment method: Pi",
  "Status: pending",
  "",
  "Thank you for choosing Shubham Holidays.",
].join("\n");

const flightAdminText = [
  "New Flights order",
  "Booking type: Flights",
  "Order / Booking ID: SHFL123",
  "Customer: Asha",
  "Email / contact: asha@example.com",
  "Mobile: 9000000000",
  "Details: Mumbai to Delhi",
  "Amount: ₹5000 / 0.01 π",
  "Payment method: Pi",
  "Status: pending",
].join("\n");

test("missing API key skips mail and does not throw, even if the old key is set", async () => {
  await withMailEnv(
    {
      RECHARGE_NOTIFY_EMAIL: "admin@example.com",
      RESEND_API_KEY: "old-provider-key",
      RESEND_FROM: "Shubham Holidays <onboarding@resend.dev>",
      BREVO_SENDER_EMAIL: "old-sender@example.com",
    },
    async () => {
      const calls = installFetch(async () => {
        throw new Error("fetch must not run");
      });
      let saved = false;
      let notify;
      try {
        saved = true;
        notify = await notifyAdminNewOrder(flightPayload());
      } catch {
        saved = false;
      }
      assert.equal(saved, true);
      assert.equal(calls.length, 0);
      assert.equal(notify.emailSent, false);
      assert.equal(notify.adminEmailSent, false);
      assert.equal(notify.customerEmailSent, false);
      assert.equal(notify.error, "");
      assert.equal(notify.skipped, true);
      assert.equal(rechargeNotifyEnvStatus().emailConfigured, false);
    },
  );
});

test("booking, recharge, and admin messages use the transactional API and keep the same copy", async () => {
  await withMailEnv(readyEnv, async () => {
    const calls = installFetch(async () => ({
      status: 201,
      body: JSON.stringify({ messageId: "<msg-1@example>" }),
    }));

    const booking = await notifyAdminNewOrder(flightPayload());
    assert.equal(booking.adminEmailSent, true);
    assert.equal(booking.customerEmailSent, true);
    assert.equal(booking.adminEmailId, "<msg-1@example>");
    assert.equal(booking.customerEmailId, "<msg-1@example>");
    assert.equal(booking.error, "");

    const recharge = await notifyNewRechargeOrder({
      orderNo: 1042,
      serviceType: "mobile",
      company: "Jio",
      mobile: "9876543210",
      customerEmail: "guest@example.com",
      customerMobile: "9876543210",
      customerName: "Ravi",
      circle: "Maharashtra",
      amountInr: 199,
      paymentMethod: "Pi",
      status: "PENDING",
    });
    assert.equal(recharge.adminEmailSent, true);
    assert.equal(recharge.customerEmailSent, true);

    const statusMail = await notifyRechargeStatus({
      orderNo: 1042,
      serviceType: "mobile",
      company: "Jio",
      mobile: "9876543210",
      customerEmail: "guest@example.com",
      customerMobile: "9876543210",
      customerName: "Ravi",
      circle: "Maharashtra",
      amountInr: 199,
      paymentMethod: "Pi",
      status: "SUCCESSFUL",
      transactionId: "TX1",
      refundPending: false,
    });
    assert.equal(statusMail.customerEmailSent, true);

    const adminConfirm = await notifyAdminNewOrder({
      bookingType: "hotel",
      kind: "hotel",
      bookingId: "SHHT9",
      orderId: "SHHT9",
      customerName: "Asha",
      customerEmail: "asha@example.com",
      paymentMethod: "Pi",
      amountInr: 8000,
      amountPi: 0.02,
      details: "Admin confirmed hotel Pi payment · SHHT9",
      status: "confirmed",
      notifyCustomer: true,
    });
    assert.equal(adminConfirm.adminEmailSent, true);

    const bookingAdmin = JSON.parse(calls[0].body);
    const bookingCustomer = JSON.parse(calls[1].body);
    assert.deepEqual(bookingAdmin.to, [{ email: "admin@example.com" }]);
    assert.equal(bookingAdmin.subject, "New Flights order · SHFL123");
    assert.equal(bookingAdmin.textContent, flightAdminText);
    assert.deepEqual(bookingCustomer.to, [{ email: "asha@example.com" }]);
    assert.equal(bookingCustomer.subject, "Flights confirmation · SHFL123");
    assert.equal(bookingCustomer.textContent, flightCustomerText);

    const rechargeCustomer = JSON.parse(calls[3].body);
    assert.equal(rechargeCustomer.subject, "Mobile Recharge confirmation · Order No. 1042");
    assert.match(rechargeCustomer.textContent, /Jio prepaid recharge/);
    assert.match(rechargeCustomer.textContent, /Thank you for choosing Shubham Holidays\./);

    const statusCustomer = JSON.parse(calls[5].body);
    assert.equal(statusCustomer.subject, "Recharge Successful · Order No. 1042");
    assert.match(statusCustomer.textContent, /Status: SUCCESSFUL/);
    assert.match(statusCustomer.textContent, /Transaction ID: TX1/);
    assert.match(statusCustomer.textContent, /Circle: Maharashtra/);

    const hotelCustomer = JSON.parse(calls[7].body);
    assert.equal(hotelCustomer.subject, "Hotels confirmation · SHHT9");
    assert.match(hotelCustomer.textContent, /Admin confirmed hotel Pi payment · SHHT9/);

    await notifyAdminNewOrder({ ...flightPayload(), status: "failed" });
    const failedFlight = JSON.parse(calls[9].body);
    assert.equal(failedFlight.subject, "Flights failed — refund pending · SHFL123");
    assert.match(failedFlight.textContent, /Thank you for choosing Shubham Holidays\./);

    await notifyRechargeStatus({
      orderNo: 1042,
      serviceType: "dth",
      company: "Tata Play",
      mobile: "1111222233",
      customerEmail: "guest@example.com",
      amountInr: 350,
      paymentMethod: "Pi",
      status: "FAILED",
      refundPending: true,
    });
    const failedRecharge = JSON.parse(calls[11].body);
    assert.equal(failedRecharge.subject, "Recharge failed — refund pending · Order No. 1042");
    assert.match(failedRecharge.textContent, /Tata Play DTH recharge/);

    assert.equal(calls.length, 12);
    for (const call of calls) {
      assert.equal(call.url, "https://api.brevo.com/v3/smtp/email");
      assert.equal(call.method, "POST");
      assert.equal(call.headers["api-key"], "mail-test-key");
      assert.equal(call.headers.Authorization, undefined);
      assert.equal(String(call.url).includes("resend.com"), false);
      const body = JSON.parse(call.body);
      assertFixedSender(body);
      assert.equal(typeof body.textContent, "string");
      assert.equal(body.htmlContent.includes(body.textContent.replace(/&/g, "&amp;")), true);
      assert.equal(/resend|brevo/i.test(body.subject + body.textContent), false);
    }
  });
});

test("a provider error is stored and the caller still gets a result", async () => {
  await withMailEnv(readyEnv, async () => {
    installFetch(async () => ({
      status: 401,
      statusText: "Unauthorized",
      body: JSON.stringify({ message: "Key not found", echo: "mail-test-key" }),
    }));
    const notify = await notifyAdminNewOrder(flightPayload());
    assert.equal(notify.emailSent, false);
    assert.equal(notify.customerEmailSent, false);
    assert.equal(notify.adminEmailStatus, 401);
    assert.match(notify.error, /admin: Email failed \(401\)/);
    assert.match(notify.error, /customer: Email failed \(401\)/);
    assert.equal(notify.error.includes("mail-test-key"), false);
    assert.match(notify.error, /\[redacted\]/);
  });
});

test("sender and reply-to stay fixed even when old sender env is set", async () => {
  await withMailEnv(
    {
      RECHARGE_NOTIFY_EMAIL: "admin@example.com",
      BREVO_API_KEY: "mail-test-key",
      BREVO_SENDER_EMAIL: "shubhamholidays01@gmail.com",
      BREVO_SENDER_NAME: "Desk",
      BREVO_FROM: "Old Name <old@example.com>",
    },
    async () => {
      const calls = installFetch(async () => ({
        status: 201,
        body: JSON.stringify({ messageId: "<id>" }),
      }));
      const notify = await notifyAdminNewOrder(flightPayload());
      assert.equal(notify.adminEmailSent, true);
      assert.equal(notify.customerEmailSent, true);
      assert.equal(calls.length, 2);
      assert.equal(rechargeNotifyEnvStatus().senderConfigured, true);
      for (const call of calls) {
        assertFixedSender(JSON.parse(call.body));
      }
    },
  );
});

test("placeholder .local customer addresses and notifyCustomer false send admin only", async () => {
  await withMailEnv(
    { ...readyEnv, BREVO_SENDER_EMAIL: "ops@shubham-holidays.com", BREVO_SENDER_NAME: "Desk" },
    async () => {
      const calls = installFetch(async () => ({
        status: 201,
        body: JSON.stringify({ messageId: "<id>" }),
      }));
      delete process.env.BREVO_FROM;
      const local = await notifyAdminNewOrder({
        ...flightPayload(),
        customerEmail: "recharge@shubhamholidays.local",
        status: "failed",
        bookingType: "flight",
      });
      assert.equal(local.adminEmailSent, true);
      assert.equal(local.customerEmailSent, false);
      const adminOnly = await notifyAdminNewOrder({
        ...flightPayload(),
        notifyCustomer: false,
        status: "FAILED",
        kind: "recharge",
        bookingType: "recharge",
        refundPending: true,
      });
      assert.equal(adminOnly.customerEmailSent, false);
      assert.equal(calls.length, 2);
      const first = JSON.parse(calls[0].body);
      assertFixedSender(first);
      assert.equal(first.subject, "New Flights order · SHFL123");
      const failedCustomerWouldBe = "Flights failed — refund pending · SHFL123";
      assert.equal(JSON.parse(calls[0].body).subject === failedCustomerWouldBe, false);
      assert.equal(
        JSON.parse(calls[1].body).subject,
        "New Mobile Recharge order · SHFL123",
      );
    },
  );
});
