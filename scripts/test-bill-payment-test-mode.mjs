/**
 * Bill Payment and Recharge TEST MODE unit checks — no network, no Pay2All.
 * Run: node scripts/test-bill-payment-test-mode.mjs
 */
import assert from "node:assert/strict";
import {
  BILL_PAYMENT_TEST_MODE,
  dummyBbpsFetchResult,
  shouldSkipPay2allBillNetwork,
} from "../src/lib/billPaymentTestMode.js";
import { testModeBbpsGet } from "../server/billPaymentTestMode.js";

assert.equal(BILL_PAYMENT_TEST_MODE, true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "electricity" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "credit-card" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "loan-repayment" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "insurance" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "education-fees" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "fastag", category: "fastag" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "mobile" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "dth" }), true);
assert.equal(shouldSkipPay2allBillNetwork({}), true);

const dummy = dummyBbpsFetchResult();
assert.equal(dummy.ok, true);
assert.equal(dummy.customerName, "");
assert.equal(dummy.dueDate, "-");
assert.equal(dummy.amountInr, null);
assert.ok(dummy.referenceId.startsWith("TESTMODE-"));

assert.equal(testModeBbpsGet("bbps-menu", { pay2allOn: true }), null);
assert.equal(testModeBbpsGet("bbps-billers", { category: "electricity", pay2allOn: true }), null);
assert.equal(testModeBbpsGet("bbps-billers", { category: "fastag", pay2allOn: true }), null);
assert.equal(
  testModeBbpsGet("bbps-biller", { category: "electricity", billerId: "LIVE", pay2allOn: true }),
  null,
);

console.log("ok — bill payment test mode helpers");
