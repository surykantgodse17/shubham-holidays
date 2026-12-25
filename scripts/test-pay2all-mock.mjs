/**
 * Mock Pay2All unit checks — no network, no real recharge, no DB.
 * Run: node scripts/test-pay2all-mock.mjs
 */
import assert from "node:assert/strict";
import {
  mapPay2allBbpsResult,
  mapPay2allResult,
  mockPay2allFetchFactory,
  pay2allBbpsBillers,
  pay2allBbpsCategories,
  pay2allBbpsFetch,
  pay2allBbpsMenu,
  pay2allBbpsPay,
  resolveCategorySlug,
  pay2allCheckStatus,
  pay2allClientIdForOrder,
  pay2allSubmitRecharge,
  pay2allWalletReady,
  providerIdForCompany,
  stripPay2allWalletSecrets,
} from "../server/pay2all.js";

process.env.PAY2ALL_API_TOKEN = "test-token-not-real";
process.env.PAY2ALL_MODE = "UAT";

const fetchImpl = mockPay2allFetchFactory();
let passed = 0;

function ok(label) {
  passed += 1;
  console.log(`ok — ${label}`);
}

assert.equal(providerIdForCompany("Jio"), 2);
assert.equal(providerIdForCompany("Airtel"), 1);
assert.equal(providerIdForCompany("Vi (Vodafone)"), 3);
assert.equal(providerIdForCompany("BSNL"), 4);
assert.equal(providerIdForCompany("Tata Play"), 5);
assert.equal(providerIdForCompany("Airtel Digital TV"), 6);
assert.equal(providerIdForCompany("Dish TV"), 7);
assert.equal(providerIdForCompany("d2h"), 8);
assert.equal(providerIdForCompany("Sun Direct"), 9);
ok("provider map (mobile + DTH)");

assert.equal(pay2allClientIdForOrder(1001), "SH-RC-1001");
assert.equal(pay2allClientIdForOrder(1001, "bill"), "SH-BP-1001");
assert.equal(pay2allClientIdForOrder(1001, "fastag"), "SH-FT-1001");
ok("client_id");

const success = await pay2allSubmitRecharge(
  { clientId: "SH-RC-MOCK-OK", providerId: 2, number: "9876543210", amount: 199 },
  { fetchImpl },
);
assert.equal(success.status_id, 1);
const mappedOk = mapPay2allResult(success);
assert.equal(mappedOk.ourStatus, "SUCCESSFUL");
assert.equal(mappedOk.refundPending, false);
ok("success map");

const fail = await pay2allSubmitRecharge(
  { clientId: "SH-RC-MOCK-FAIL", providerId: 1, number: "9876543211", amount: 99 },
  { fetchImpl },
);
assert.equal(fail.status_id, 2);
const mappedFail = mapPay2allResult(fail);
assert.equal(mappedFail.ourStatus, "FAILED");
assert.equal(mappedFail.refundPending, true);
ok("fail → FAILED + refund_pending");

const pending = await pay2allSubmitRecharge(
  { clientId: "SH-RC-MOCK-PEND", providerId: 3, number: "9876543212", amount: 50 },
  { fetchImpl },
);
assert.equal(pending.status_id, 3);
assert.equal(mapPay2allResult(pending).ourStatus, "PROVIDER_PENDING");
ok("pending map");

const again = await pay2allSubmitRecharge(
  { clientId: "SH-RC-MOCK-OK", providerId: 2, number: "9876543210", amount: 199 },
  { fetchImpl },
);
assert.equal(again.status_id, 1);
assert.equal(again.data.txn_id, success.data.txn_id);
ok("idempotent client_id (no double debit mock)");

const status = await pay2allCheckStatus({ clientId: "SH-RC-MOCK-OK" }, { fetchImpl });
assert.equal(status.status_id, 1);
ok("status check");

const dth = await pay2allSubmitRecharge(
  {
    clientId: "SH-RC-MOCK-DTH",
    providerId: 5,
    number: "02800129720",
    amount: 350,
    serviceType: "dth",
    customerMobile: "9876543210",
    mode: "UAT",
  },
  { fetchImpl },
);
assert.equal(dth.status_id, 1);
assert.equal(mapPay2allResult(dth).ourStatus, "SUCCESSFUL");
ok("DTH UAT mock submit (type DTH, no wallet)");

const cats = await pay2allBbpsCategories({}, { fetchImpl });
assert.equal(cats.ok, true);
assert.ok(cats.categories.some((c) => c.billerSlug === "electricity"));
assert.ok(cats.categories.some((c) => c.billerSlug === "credit-card" && c.name === "Credit Card"));
assert.ok(cats.categories.some((c) => c.billerSlug === "loan-repayment" && c.name === "Loan Repayment"));
assert.ok(cats.categories.some((c) => c.billerSlug === "insurance" && c.name === "Insurance"));
assert.ok(cats.categories.some((c) => c.billerSlug === "education-fees" && c.name === "Education Fees"));
assert.ok(cats.categories.some((c) => c.billerSlug === "fastag"));
ok("BBPS categories mock");

const menu = await pay2allBbpsMenu({}, { fetchImpl });
assert.equal(menu.ok, true);
const creditMenu = menu.categories.find((c) => c.slug === "credit-card");
assert.ok(creditMenu);
assert.equal(creditMenu.available, true);
assert.equal(creditMenu.liveSlug, "credit-card");
assert.equal(creditMenu.liveName, "Credit Card");
ok("BBPS menu includes credit card bill category");

const loanMenu = menu.categories.find((c) => c.slug === "loan-repayment");
assert.ok(loanMenu);
assert.equal(loanMenu.available, true);
assert.equal(loanMenu.liveSlug, "loan-repayment");
const insuranceMenu = menu.categories.find((c) => c.slug === "insurance");
assert.ok(insuranceMenu);
assert.equal(insuranceMenu.available, true);
assert.equal(insuranceMenu.liveSlug, "insurance");
const educationMenu = menu.categories.find((c) => c.slug === "education-fees");
assert.ok(educationMenu);
assert.equal(educationMenu.available, true);
assert.equal(educationMenu.liveSlug, "education-fees");
ok("BBPS menu includes loan repayment, insurance, and education fees");

const billers = await pay2allBbpsBillers({ category: "electricity" }, { fetchImpl });
assert.equal(billers.ok, true);
assert.ok(billers.billers.length >= 1);
ok("BBPS billers mock");

const creditBillers = await pay2allBbpsBillers({ category: "credit-card" }, { fetchImpl });
assert.equal(creditBillers.ok, true);
assert.ok(creditBillers.billers.length >= 1);
assert.ok(creditBillers.billers.every((b) => String(b.billerId).startsWith("MOCK-CREDIT-CARD")));
ok("BBPS credit card billers mock");

const loanBillers = await pay2allBbpsBillers({ category: "loan-repayment" }, { fetchImpl });
assert.equal(loanBillers.ok, true);
assert.ok(loanBillers.billers.length >= 1);
ok("BBPS loan repayment billers mock");

const insuranceBillers = await pay2allBbpsBillers({ category: "insurance" }, { fetchImpl });
assert.equal(insuranceBillers.ok, true);
assert.ok(insuranceBillers.billers.length >= 1);
ok("BBPS insurance billers mock");

const educationBillers = await pay2allBbpsBillers({ category: "education-fees" }, { fetchImpl });
assert.equal(educationBillers.ok, true);
assert.ok(educationBillers.billers.length >= 1);
ok("BBPS education fees billers mock");

const resolvedCredit = resolveCategorySlug("credit-card", [
  { name: "Fleet Card Recharge", billerSlug: "fleet-card-recharge" },
  { name: "Credit Card", billerSlug: "credit-card" },
]);
assert.equal(resolvedCredit?.slug, "credit-card");
assert.equal(resolvedCredit?.name, "Credit Card");
ok("credit card slug does not match fleet card");

const fetched = await pay2allBbpsFetch(
  {
    billerId: billers.billers[0].billerId,
    params: { "Consumer Number": "123456789" },
    mobileNumber: "9876543210",
  },
  { fetchImpl },
);
assert.equal(fetched.ok, true);
assert.equal(fetched.amountInr, 540);
assert.ok(fetched.referenceId);
ok("BBPS fetch mock (no wallet debit)");

const paid = await pay2allBbpsPay(
  {
    clientId: "SH-BP-MOCK-OK",
    billerId: billers.billers[0].billerId,
    referenceId: fetched.referenceId,
    params: { "Consumer Number": "123456789" },
    amount: 540,
    mobile: "9876543210",
  },
  { fetchImpl },
);
assert.equal(paid.status_id, 1);
assert.equal(mapPay2allBbpsResult(paid).ourStatus, "SUCCESSFUL");
const stripped = stripPay2allWalletSecrets(paid);
assert.equal(stripped?.data?.walletBalance, undefined);
ok("BBPS pay mock + wallet stripped");

delete process.env.PAY2ALL_WALLET_READY;
assert.equal(pay2allWalletReady(), false);
process.env.PAY2ALL_WALLET_READY = "1";
assert.equal(pay2allWalletReady(), true);
delete process.env.PAY2ALL_WALLET_READY;
assert.equal(pay2allWalletReady(), false);
ok("wallet-ready flag is env only (no balance call)");

console.log(`\n${passed} checks passed (mock only; Pay2All not called for real).`);
