/**
 * Education Fees stored list checks. No network and no Pay2All.
 * Run: node scripts/test-education-fees-stored-list.mjs
 */
import assert from "node:assert/strict";
import {
  isEducationFeesCategory,
  storedEducationFeesBillers,
} from "../server/educationFeesBillers.js";
import { BILL_PAYMENT_TEST_MODE } from "../src/lib/billPaymentTestMode.js";
import { CUSTOMER_EMAIL_PAUSED } from "../server/rechargeNotify.js";

assert.equal(BILL_PAYMENT_TEST_MODE, true);
assert.equal(CUSTOMER_EMAIL_PAUSED, true);
assert.equal(isEducationFeesCategory("education-fees"), true);
assert.equal(isEducationFeesCategory("electricity"), false);

const stored = storedEducationFeesBillers();
assert.equal(stored.ok, true);
assert.equal(stored.stored, true);
assert.equal(stored.count, 20000);
assert.equal(stored.billers.length, 20000);
assert.equal(stored.billers[0].billerId, "EDU017960UTT01");
assert.equal(stored.billers[0].billerName, "5Th Centenary School");
assert.equal(stored.billers[2].billerId, "EDU001861BIH01");
assert.equal(stored.billers[2].billerName, "A A M Childrens Academy");
assert.equal(
  stored.billers.some((row) => row.place),
  false,
);

const ids = new Set(stored.billers.map((row) => row.billerId));
assert.equal(ids.size, 20000);

console.log("ok — education fees stored list");
