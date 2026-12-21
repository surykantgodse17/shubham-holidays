import assert from "node:assert/strict";
import test from "node:test";
import {
  CUSTOMER_EMAIL_PAUSED,
  customerEmailPaused,
  notifyAdminNewOrder,
  notifyNewRechargeOrder,
  notifyRechargeStatus,
  rechargeNotifyEnvStatus,
  sendAdminTestMail,
} from "./rechargeNotify.js";

const MAIL_ENV = [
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

const EXPECTED_FROM = "Shubham Holidays <orders@shubham-holidays.com>";
const EXPECTED_REPLY_TO = "shubhamholidays01@gmail.com";

function assertFixedSender(body) {
  assert.equal(body.from, EXPECTED_FROM);
  assert.equal(body.reply_to, EXPECTED_REPLY_TO);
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

test("customer transactional mail stays paused during testing", () => {
  assert.equal(CUSTOMER_EMAIL_PAUSED, true);
  assert.equal(customerEmailPaused(), true);
});

test("missing API key skips mail and does not throw", async () => {
  await withMailEnv(
    {
      RECHARGE_NOTIFY_EMAIL: "admin@example.com",
      RESEND_FROM: "Shubham Holidays <onboarding@resend.dev>",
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

test("booking, recharge, and admin messages use Resend and keep the same copy", async () => {
  await withMailEnv(readyEnv, async () => {
    const calls = installFetch(async () => ({
      status: 200,
      body: JSON.stringify({ id: "msg-1" }),
    }));

    const booking = await notifyAdminNewOrder(flightPayload());
    assert.equal(booking.adminEmailSent, true);
    assert.equal(booking.customerEmailSent, false);
    assert.equal(booking.adminEmailId, "msg-1");
    assert.equal(booking.customerEmailId, "");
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
    assert.equal(recharge.customerEmailSent, false);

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
    assert.equal(statusMail.adminEmailSent, true);
    assert.equal(statusMail.customerEmailSent, false);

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
    assert.equal(adminConfirm.customerEmailSent, false);

    const bookingAdmin = JSON.parse(calls[0].body);
    assert.deepEqual(bookingAdmin.to, ["admin@example.com"]);
    assert.equal(bookingAdmin.subject, "New Flights order · SHFL123");
    assert.equal(bookingAdmin.text, flightAdminText);

    const rechargeAdmin = JSON.parse(calls[1].body);
    assert.deepEqual(rechargeAdmin.to, ["admin@example.com"]);
    assert.equal(rechargeAdmin.subject, "New Mobile Recharge order · Order No. 1042");
    assert.match(rechargeAdmin.text, /Jio prepaid recharge/);
    assert.equal(rechargeAdmin.text.includes("Thank you for choosing Shubham Holidays."), false);

    const statusAdmin = JSON.parse(calls[2].body);
    assert.deepEqual(statusAdmin.to, ["admin@example.com"]);
    assert.equal(statusAdmin.subject, "New Mobile Recharge order · Order No. 1042");
    assert.match(statusAdmin.text, /Status: SUCCESSFUL/);
    assert.match(statusAdmin.text, /Transaction ID: TX1/);
    assert.match(statusAdmin.text, /Circle: Maharashtra/);

    const hotelAdmin = JSON.parse(calls[3].body);
    assert.deepEqual(hotelAdmin.to, ["admin@example.com"]);
    assert.equal(hotelAdmin.subject, "New Hotels order · SHHT9");
    assert.match(hotelAdmin.text, /Admin confirmed hotel Pi payment · SHHT9/);

    await notifyAdminNewOrder({ ...flightPayload(), status: "failed" });
    const failedFlight = JSON.parse(calls[4].body);
    assert.deepEqual(failedFlight.to, ["admin@example.com"]);
    assert.equal(failedFlight.subject, "New Flights order · SHFL123");
    assert.match(failedFlight.text, /Status: failed/);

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
    const failedRecharge = JSON.parse(calls[5].body);
    assert.deepEqual(failedRecharge.to, ["admin@example.com"]);
    assert.equal(failedRecharge.subject, "New DTH Recharge order · Order No. 1042");
    assert.match(failedRecharge.text, /Tata Play DTH recharge/);

    const customerCopyWouldBe = [
      "Flights confirmation · SHFL123",
      "Mobile Recharge confirmation · Order No. 1042",
      "Recharge Successful · Order No. 1042",
      "Hotels confirmation · SHHT9",
      "Flights failed — refund pending · SHFL123",
      "Recharge failed — refund pending · Order No. 1042",
    ];
    assert.equal(calls.length, 6);
    for (const call of calls) {
      assert.equal(call.url, "https://api.resend.com/emails");
      assert.equal(call.method, "POST");
      assert.equal(call.headers.Authorization, "Bearer mail-test-key");
      assert.equal(call.headers["api-key"], undefined);
      const body = JSON.parse(call.body);
      assert.deepEqual(body.to, ["admin@example.com"]);
      assert.equal(customerCopyWouldBe.includes(body.subject), false);
      assertFixedSender(body);
      assert.equal(String(body.from).includes("booking@"), false);
      assert.equal(typeof body.text, "string");
      assert.equal(body.html.includes(body.text.replace(/&/g, "&amp;")), true);
      assert.equal(/resend/i.test(body.subject + body.text), false);
    }
  });
});

test("customer mail is skipped for booking, recharge, DTH, bill, and FASTag", async () => {
  await withMailEnv(readyEnv, async () => {
    const calls = installFetch(async () => ({
      status: 200,
      body: JSON.stringify({ id: "msg-pause" }),
    }));

    const kinds = [
      { bookingType: "flight", kind: "flight", orderId: "SHFL1", customerEmail: "guest@example.com" },
      { bookingType: "hotel", kind: "hotel", orderId: "SHHT1", customerEmail: "guest@example.com" },
      { bookingType: "bus", kind: "bus", orderId: "SHBS1", customerEmail: "guest@example.com" },
      { bookingType: "listing", kind: "listing", orderId: "SHPK1", customerEmail: "guest@example.com" },
    ];
    for (const payload of kinds) {
      const notify = await notifyAdminNewOrder({
        ...payload,
        bookingId: payload.orderId,
        customerName: "Asha",
        paymentMethod: "Pi",
        amountInr: 500,
        details: "Test",
        status: "pending",
        notifyCustomer: true,
      });
      assert.equal(notify.adminEmailSent, true);
      assert.equal(notify.customerEmailSent, false);
      assert.equal(notify.error, "");
    }

    const services = [
      { serviceType: "mobile", company: "Jio", mobile: "9876543210" },
      { serviceType: "dth", company: "Tata Play", mobile: "1111222233" },
      { serviceType: "bill", company: "MSEB", mobile: "9876543210", bbpsCategory: "electricity" },
      { serviceType: "fastag", company: "HDFC Bank FASTag", mobile: "9876543210", bbpsCategory: "fastag" },
    ];
    for (const [index, service] of services.entries()) {
      const created = await notifyNewRechargeOrder({
        orderNo: 2000 + index,
        ...service,
        customerEmail: "guest@example.com",
        customerMobile: "9876543210",
        customerName: "Ravi",
        amountInr: 199,
        paymentMethod: "Pi",
        status: "PENDING",
      });
      assert.equal(created.adminEmailSent, true);
      assert.equal(created.customerEmailSent, false);
      const statusMail = await notifyRechargeStatus({
        orderNo: 2000 + index,
        ...service,
        customerEmail: "guest@example.com",
        customerMobile: "9876543210",
        customerName: "Ravi",
        amountInr: 199,
        paymentMethod: "Pi",
        status: "SUCCESSFUL",
        transactionId: "TXP",
        refundPending: false,
      });
      assert.equal(statusMail.adminEmailSent, true);
      assert.equal(statusMail.customerEmailSent, false);
    }

    assert.equal(calls.length, 12);
    for (const call of calls) {
      const body = JSON.parse(call.body);
      assert.deepEqual(body.to, ["admin@example.com"]);
      assert.equal(body.to.includes("guest@example.com"), false);
    }
  });
});

test("admin test mail still goes only to the business inbox while customer mail is paused", async () => {
  await withMailEnv(readyEnv, async () => {
    const calls = installFetch(async () => ({
      status: 200,
      body: JSON.stringify({ id: "test-mail-pause" }),
    }));
    const sent = await sendAdminTestMail();
    assert.equal(sent.id, "test-mail-pause");
    assert.equal(calls.length, 1);
    const body = JSON.parse(calls[0].body);
    assert.deepEqual(body.to, ["shubhamholidays01@gmail.com"]);
    assert.equal(body.subject, "SHUBHAM HOLIDAYS test mail");
    assertFixedSender(body);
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
    assert.equal(notify.error.includes("customer:"), false);
    assert.equal(notify.error.includes("mail-test-key"), false);
    assert.match(notify.error, /\[redacted\]/);
  });
});

test("sender and reply-to stay fixed even when old sender env is set", async () => {
  await withMailEnv(
    {
      RECHARGE_NOTIFY_EMAIL: "admin@example.com",
      RESEND_API_KEY: "mail-test-key",
      RESEND_FROM: "Old Name <old@example.com>",
    },
    async () => {
      const calls = installFetch(async () => ({
        status: 200,
        body: JSON.stringify({ id: "id-1" }),
      }));
      const notify = await notifyAdminNewOrder(flightPayload());
      assert.equal(notify.adminEmailSent, true);
      assert.equal(notify.customerEmailSent, false);
      assert.equal(calls.length, 1);
      assert.equal(rechargeNotifyEnvStatus().senderConfigured, true);
      for (const call of calls) {
        assert.equal(call.url, "https://api.resend.com/emails");
        assertFixedSender(JSON.parse(call.body));
      }
    },
  );
});

test("placeholder .local customer addresses and notifyCustomer false send admin only", async () => {
  await withMailEnv(
    { ...readyEnv, RESEND_FROM: "Desk <ops@shubham-holidays.com>" },
    async () => {
      const calls = installFetch(async () => ({
        status: 200,
        body: JSON.stringify({ id: "id-1" }),
      }));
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
      assert.deepEqual(JSON.parse(calls[0].body).to, ["admin@example.com"]);
      assert.deepEqual(JSON.parse(calls[1].body).to, ["admin@example.com"]);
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
