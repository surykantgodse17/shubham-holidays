import assert from "node:assert/strict";
import test from "node:test";
import {
  adminKeyFromHeaders,
  adminTestMailError,
  handleAdminTestMail,
  isAdminMailTestRequest,
} from "./adminTestMail.js";
import { GET, POST } from "../api/health.js";

const MAIL_ENV = [
  "RESEND_API_KEY",
  "BREVO_API_KEY",
  "RECHARGE_NOTIFY_EMAIL",
  "FLIGHT_TICKET_ADMIN_KEY",
  "ADMIN_TICKET_SECRET",
];

async function withEnv(overrides, fn) {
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
    if (String(call.url).includes("brevo.com")) {
      throw new Error("Brevo must not be called");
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

test("mail-test path detection covers the public URL and the health rewrite", () => {
  assert.equal(isAdminMailTestRequest("https://shubham-holidays.com/api/admin/mail-test"), true);
  assert.equal(isAdminMailTestRequest("http://localhost/api/health?mailTest=1"), true);
  assert.equal(isAdminMailTestRequest("http://localhost/api/health"), false);
  assert.equal(adminKeyFromHeaders({ "x-admin-key": "abc" }), "abc");
});

test("missing or wrong admin key does not send mail", async () => {
  await withEnv({ RESEND_API_KEY: "mail-test-key", FLIGHT_TICKET_ADMIN_KEY: "admin-test-key" }, async () => {
    const calls = installFetch(async () => {
      throw new Error("fetch must not run");
    });
    await assert.rejects(() => handleAdminTestMail({}), (err) => err.status === 401);
    await assert.rejects(
      () => handleAdminTestMail({ "x-admin-key": "wrong-key" }),
      (err) => err.status === 403,
    );
    assert.equal(calls.length, 0);
  });
});

test("admin key sends exactly one hardcoded test mail through the existing helper", async () => {
  await withEnv({ RESEND_API_KEY: "mail-test-key", FLIGHT_TICKET_ADMIN_KEY: "admin-test-key" }, async () => {
    const calls = installFetch(async () => ({
      status: 200,
      body: JSON.stringify({ id: "test-mail-1" }),
    }));
    const result = await handleAdminTestMail({
      authorization: "Bearer admin-test-key",
    });
    assert.equal(result.ok, true);
    assert.equal(result.sent, true);
    assert.equal(result.to, "shubhamholidays01@gmail.com");
    assert.equal(result.subject, "SHUBHAM HOLIDAYS test mail");
    assert.equal(result.id, "test-mail-1");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.resend.com/emails");
    const body = JSON.parse(calls[0].body);
    assert.deepEqual(body.to, ["shubhamholidays01@gmail.com"]);
    assert.equal(body.subject, "SHUBHAM HOLIDAYS test mail");
    assert.equal(body.from, "SHUBHAM HOLIDAYS <booking@shubham-holidays.com>");
    assert.equal(body.reply_to, "shubhamholidays01@gmail.com");
    assert.equal(JSON.stringify(result).includes("mail-test-key"), false);
    assert.equal(JSON.stringify(result).includes("admin-test-key"), false);
  });
});

test("health GET stays public and mail-test POST without a key stays closed", async () => {
  await withEnv({ RESEND_API_KEY: "mail-test-key", FLIGHT_TICKET_ADMIN_KEY: "admin-test-key" }, async () => {
    const calls = installFetch(async () => {
      throw new Error("fetch must not run");
    });
    const health = await GET();
    const healthBody = await health.json();
    assert.equal(health.status, 200);
    assert.equal(healthBody.ok, true);

    const blocked = await POST(
      new Request("http://localhost/api/health?mailTest=1", { method: "POST" }),
    );
    assert.equal(blocked.status, 401);
    const blockedBody = await blocked.json();
    assert.equal(blockedBody.ok, false);
    assert.equal(calls.length, 0);

    const ordinaryPost = await POST(new Request("http://localhost/api/health", { method: "POST" }));
    assert.equal(ordinaryPost.status, 200);
    assert.equal((await ordinaryPost.json()).ok, true);
    assert.equal(calls.length, 0);
  });
});

test("provider errors are returned without the API key", async () => {
  await withEnv({ RESEND_API_KEY: "mail-test-key", FLIGHT_TICKET_ADMIN_KEY: "admin-test-key" }, async () => {
    installFetch(async () => ({
      status: 401,
      statusText: "Unauthorized",
      body: JSON.stringify({ message: "Key not found", echo: "mail-test-key" }),
    }));
    try {
      await handleAdminTestMail({ "x-admin-key": "admin-test-key" });
      assert.fail("expected send failure");
    } catch (err) {
      assert.equal(err.status, 502);
      const safe = adminTestMailError(err);
      assert.equal(safe.status, 502);
      assert.equal(safe.error.includes("mail-test-key"), false);
      assert.match(safe.error, /\[redacted\]/);
    }
  });
});
