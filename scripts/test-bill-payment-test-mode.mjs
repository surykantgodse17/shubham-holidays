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
  testModeRechargeCircles,
  testModeRechargePlans,
} from "../src/lib/billPaymentTestMode.js";
import { testModeBbpsGet } from "../server/billPaymentTestMode.js";

assert.equal(BILL_PAYMENT_TEST_MODE, true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "electricity" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "credit-card" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "loan-repayment" }), true);
assert.equal(shouldSkipPay2allBillNetwork({ serviceType: "bill", category: "insurance" }), true);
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

const menu = testModeBbpsMenu({ includeFastag: true, fastagAvailable: false });
assert.equal(menu.ok, true);
assert.equal(menu.blocked, false);
assert.equal(menu.fastag.available, false);
assert.ok(menu.categories.some((c) => c.slug === "electricity"));
assert.ok(menu.categories.some((c) => c.slug === "credit-card" && c.label === "Credit Card"));
assert.ok(menu.categories.some((c) => c.slug === "loan-repayment" && c.label === "Loan Repayment"));
assert.ok(menu.categories.some((c) => c.slug === "insurance" && c.label === "Insurance"));
assert.ok(!menu.categories.some((c) => c.slug === "subscription"));
assert.ok(!menu.categories.some((c) => c.slug === "municipal-taxes"));

const billers = testModeBbpsBillers("electricity");
assert.equal(billers.billers[0].billerId, "TEST-BOARD");

const creditBillers = testModeBbpsBillers("credit-card");
assert.equal(creditBillers.category, "credit-card");
assert.equal(creditBillers.billers[0].billerId, "TEST-BOARD");
assert.equal(creditBillers.billers[0].billerName, "Test Board");

const details = testModeBbpsBillerDetails("TEST-BOARD");
assert.deepEqual(
  details.params.map((p) => p.paramName),
  ["State", "Board", "Consumer Number"],
);

const creditDetails = testModeBbpsBillerDetails("TEST-BOARD", "credit-card");
assert.deepEqual(
  creditDetails.params.map((p) => p.paramName),
  ["Last 4 Digits of Credit Card", "Registered Mobile No"],
);
assert.equal(creditDetails.params[0].minLength, "4");
assert.equal(creditDetails.params[0].maxLength, "4");
assert.equal(creditDetails.params[1].minLength, "10");
assert.equal(creditDetails.params[1].maxLength, "10");
assert.ok(!creditDetails.params.some((p) => ["State", "Board", "Consumer Number"].includes(p.paramName)));

const loanDetails = testModeBbpsBillerDetails("TEST-BOARD", "loan-repayment");
assert.deepEqual(
  loanDetails.params.map((p) => p.paramName),
  ["Loan Account Number"],
);
assert.equal(loanDetails.params[0].dataType, "ALPHANUMERIC");
assert.ok(!loanDetails.params.some((p) => ["State", "Board", "Consumer Number"].includes(p.paramName)));

const insuranceDetails = testModeBbpsBillerDetails("TEST-BOARD", "insurance");
assert.deepEqual(
  insuranceDetails.params.map((p) => p.paramName),
  ["Policy Number"],
);
assert.equal(insuranceDetails.params[0].dataType, "ALPHANUMERIC");
assert.ok(!insuranceDetails.params.some((p) => ["State", "Board", "Consumer Number"].includes(p.paramName)));

const creditCatalog = testModeBbpsGet("bbps-biller", {
  category: "credit-card",
  billerId: "TEST-BOARD",
  pay2allOn: true,
});
assert.deepEqual(
  creditCatalog.params.map((p) => p.paramName),
  ["Last 4 Digits of Credit Card", "Registered Mobile No"],
);

const electricityCatalog = testModeBbpsGet("bbps-biller", {
  category: "electricity",
  billerId: "TEST-BOARD",
  pay2allOn: true,
});
assert.deepEqual(
  electricityCatalog.params.map((p) => p.paramName),
  ["State", "Board", "Consumer Number"],
);

assert.equal(
  testModeBbpsGet("bbps-billers", { category: "fastag", pay2allOn: true }).billers[0].billerId,
  "TEST-BOARD",
);
assert.deepEqual(
  testModeBbpsGet("bbps-biller", { category: "fastag", billerId: "TEST-BOARD", pay2allOn: true }).params.map(
    (p) => p.paramName,
  ),
  ["Vehicle Number"],
);
const circles = testModeRechargeCircles();
assert.equal(circles.ok, true);
assert.ok(circles.circles.some((c) => /maharashtra/i.test(c.name)));
const mobilePlans = testModeRechargePlans({ providerId: 2, circleId: 1 });
assert.equal(mobilePlans.ok, true);
assert.ok(mobilePlans.plans.length > 0);
assert.equal(mobilePlans.providerId, 2);
const dthPlans = testModeRechargePlans({ providerId: 5 });
assert.equal(dthPlans.ok, true);
assert.ok(dthPlans.plans.length > 0);
assert.equal(dthPlans.type, "dth");
assert.ok(testModeBbpsGet("bbps-menu", { pay2allOn: true }));
assert.equal(testModeBbpsGet("bbps-menu", { pay2allOn: true }).categories.length, 11);
assert.equal(
  testModeBbpsGet("bbps-billers", { category: "loan-repayment", pay2allOn: true }).billers[0].billerId,
  "TEST-BOARD",
);
assert.deepEqual(
  testModeBbpsGet("bbps-biller", { category: "insurance", billerId: "LIVE-INSURER", pay2allOn: true }).params.map(
    (p) => p.paramName,
  ),
  ["Policy Number"],
);
assert.deepEqual(
  testModeBbpsGet("bbps-biller", { category: "loan-repayment", billerId: "LIVE-LENDER", pay2allOn: true }).params.map(
    (p) => p.paramName,
  ),
  ["Loan Account Number"],
);

console.log("ok — bill payment test mode helpers");
