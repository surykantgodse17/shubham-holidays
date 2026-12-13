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
  pay2allBbpsPay,
  pay2allCheckStatus,
  pay2allClientIdForOrder,
  pay2allLiveWalletDebitAllowed,
  pay2allSubmitRecharge,
  providerIdForCompany,
  resolvePay2allRechargeMode,
  staticBbpsBillersEnvelope,
  staticBbpsCategoriesEnvelope,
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
assert.ok(cats.categories.some((c) => c.billerSlug === "fastag"));
ok("BBPS categories mock");

const billers = await pay2allBbpsBillers({ category: "electricity" }, { fetchImpl });
assert.equal(billers.ok, true);
assert.ok(billers.billers.length >= 1);
ok("BBPS billers mock");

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


assert.equal(pay2allLiveWalletDebitAllowed(), false);
assert.equal(resolvePay2allRechargeMode("LIVE"), "UAT");
ok("Testnet LIVE debit blocked without PAY2ALL_ALLOW_LIVE_RECHARGE");

const staticCats = staticBbpsCategoriesEnvelope();
assert.equal(staticCats.ok, true);
assert.ok(staticCats.categories.some((c) => c.billerSlug === "electricity"));
assert.ok(staticCats.categories.some((c) => c.billerSlug === "fastag"));
const staticBillers = staticBbpsBillersEnvelope("electricity");
assert.ok(staticBillers.billers.length >= 1);
ok("static BBPS directory helpers");

const paidLiveReq = await pay2allBbpsPay(
  {
    clientId: "SH-BP-MOCK-UAT",
    billerId: "MOCK-ELECTRICITY-1",
    referenceId: "MOCK-REF-1",
    params: { "Consumer Number": "123456789" },
    amount: 100,
    mobile: "9876543210",
    mode: "LIVE",
  },
  { fetchImpl },
);
assert.equal(paidLiveReq.status_id, 1);
ok("BBPS pay requested LIVE still mock-safe via resolvePay2allRechargeMode");

console.log(`\n${passed} checks passed (mock only; Pay2All not called for real).`);
