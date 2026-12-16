import assert from "node:assert/strict";
import test from "node:test";
import { createUserToAppPayment, readIncompletePayment } from "./piUserPayments.js";

const BODY = JSON.stringify({
  payment: {
    amount: 0.0000138,
    memo: "Shubham Holidays · Jio recharge",
    metadata: { bookingId: "SH1", orderToken: "keep-me" },
  },
});

function installFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), method: opts.method || "GET", body: opts.body, headers: opts.headers });
    const res = await handler(calls.at(-1));
    return {
      status: res.status,
      text: async () => res.body ?? "",
    };
  };
  return calls;
}

test("create forwards the SDK body to /payments/user_to_app and returns the identifier", async () => {
  const calls = installFetch(async (call) => {
    assert.equal(call.url, "https://api.minepi.com/v2/payments/user_to_app");
    assert.equal(call.body, BODY);
    assert.equal(call.headers.Authorization, "Bearer user-token");
    return { status: 200, body: JSON.stringify({ identifier: "pay_new", amount: 0.0000138 }) };
  });
  const data = await createUserToAppPayment("Bearer user-token", BODY);
  assert.equal(data.identifier, "pay_new");
  assert.equal(calls.length, 1);
  assert.equal(calls.some((c) => c.url.endsWith("/payments") && !c.url.includes("user_to_app")), false);
});

test("404 with a stuck incomplete payment is cleared once, then create succeeds", async () => {
  const previous = process.env.PI_NETWORK_API_KEY;
  process.env.PI_NETWORK_API_KEY = "server-key";
  let creates = 0;
  const calls = installFetch(async (call) => {
    if (call.url.endsWith("/payments/user_to_app")) {
      creates += 1;
      assert.equal(call.body, BODY);
      if (creates === 1) return { status: 404, body: JSON.stringify({ status: 404, error: "Not Found" }) };
      return { status: 200, body: JSON.stringify({ identifier: "pay_retry" }) };
    }
    if (call.url.endsWith("/payments/incomplete")) {
      return {
        status: 200,
        body: JSON.stringify({
          exists: true,
          payment: { identifier: "pay_old", transaction: null },
        }),
      };
    }
    if (call.url.endsWith("/payments/pay_old/cancel")) {
      assert.equal(call.headers.Authorization, "Key server-key");
      return { status: 200, body: "{}" };
    }
    throw new Error(`unexpected ${call.url}`);
  });
  const data = await createUserToAppPayment("Bearer user-token", BODY);
  assert.equal(data.identifier, "pay_retry");
  assert.equal(creates, 2);
  assert.equal(calls.filter((c) => c.url.endsWith("/cancel")).length, 1);
  if (previous === undefined) delete process.env.PI_NETWORK_API_KEY;
  else process.env.PI_NETWORK_API_KEY = previous;
});

test("404 with nothing to clear stays a friendly error and does not invent a payment", async () => {
  const previous = process.env.PI_NETWORK_API_KEY;
  process.env.PI_NETWORK_API_KEY = "server-key";
  installFetch(async (call) => {
    if (call.url.endsWith("/payments/user_to_app")) {
      return { status: 404, body: JSON.stringify({ status: 404, error: "Not Found" }) };
    }
    if (call.url.endsWith("/payments/incomplete")) {
      return { status: 404, body: JSON.stringify({ status: 404, error: "Not Found" }) };
    }
    throw new Error(`unexpected ${call.url}`);
  });
  await assert.rejects(
    () => createUserToAppPayment("Bearer user-token", BODY),
    (err) => {
      assert.equal(err.message, "We couldn't start the Pi payment. Please try again.");
      assert.equal(err.status, 502);
      assert.doesNotMatch(err.message, /404|Pay2All|axios/i);
      return true;
    },
  );
  if (previous === undefined) delete process.env.PI_NETWORK_API_KEY;
  else process.env.PI_NETWORK_API_KEY = previous;
});

test("incomplete 404 is an empty result, not an error", async () => {
  installFetch(async () => ({ status: 404, body: JSON.stringify({ status: 404, error: "Not Found" }) }));
  const data = await readIncompletePayment("Bearer user-token");
  assert.deepEqual(data, { exists: false });
});
