/**
 * Bill Payment TEST MODE unit checks — no network, no Pay2All.
 * Run: node scripts/test-bill-payment-test-mode.mjs
 */
import assert from "node:assert/strict";
import {
  BILL_PAYMENT_TEST_MODE,
  dummyBbpsFetchResult,
  shouldSkipPay2allBillNetwork,
  testModeBbpsBillerDetails,
  testModeBbpsBillers,
  testModeBbpsMenu,
} from "../src/lib/billPaymentTestMode.js";
import { testModeBbpsGet } from "../server/billPaymentTestMode.js";

assert.equal(BILL_PAYMENT_TEST_MODE, true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "electricity" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "fastag", category: "fastag" }), false);
assert.equal(shouldSkipPay2allBillNetwork({}), true);

const dummy = dummyBbpsFetchResult();
assert.equal(dummy.ok, true);
assert.equal(dummy.customerName, "Customer");
assert.equal(dummy.dueDate, "-");
assert.equal(dummy.amountInr, null);
assert.ok(dummy.referenceId.startsWith("TESTMODE-"));

const menu = testModeBbpsMenu({ includeFastag: true, fastagAvailable: false });
assert.equal(menu.ok, true);
assert.equal(menu.blocked, false);
assert.equal(menu.fastag.available, false);
assert.ok(menu.categories.some((c) => c.slug === "electricity"));

const billers = testModeBbpsBillers("electricity");
assert.equal(billers.billers[0].billerId, "TEST-BOARD");

const details = testModeBbpsBillerDetails("TEST-BOARD");
assert.deepEqual(
  details.params.map((p) => p.paramName),
  ["State", "Board", "Consumer Number"],
);

assert.equal(testModeBbpsGet("bbps-billers", { category: "fastag", pay2allOn: false }), null);
assert.ok(testModeBbpsGet("bbps-menu", { pay2allOn: false }));
assert.equal(testModeBbpsGet("bbps-menu", { pay2allOn: true }), null);

console.log("ok — bill payment test mode helpers");
