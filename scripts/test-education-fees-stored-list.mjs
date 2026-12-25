/**
 * Education Fees stored list checks. No network and no Pay2All.
 * Run: node scripts/test-education-fees-stored-list.mjs
 */
import assert from "node:assert/strict";
import {
  isEducationFeesCategory,
  isStoredEducationFeesBiller,
  storedEducationFeesBillerDetails,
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
assert.equal(stored.billers[0].place, "IND-UTT-Udham Singh Nagar");
assert.equal(stored.billers[2].billerId, "EDU001861BIH01");
assert.equal(stored.billers[2].billerName, "A A M Childrens Academy");
assert.equal(stored.billers[2].place, "IND-BIH-Katihar");
assert.equal(
  stored.billers.every((row) => typeof row.place === "string" && row.place.trim()),
  true,
);
const shortPlace = stored.billers.find((row) => row.billerId === "AESE00000KER02");
assert.equal(shortPlace?.billerName, "A E S English Medium School");
assert.equal(shortPlace?.place, "IND-KER");
const countryOnly = stored.billers.find((row) => row.place === "IND");
assert.ok(countryOnly);
assert.equal(stored.stored, true);

const ids = new Set(stored.billers.map((row) => row.billerId));
assert.equal(ids.size, 20000);

const details = storedEducationFeesBillerDetails("EDU001861BIH01");
assert.equal(details.ok, true);
assert.equal(details.stored, true);
assert.equal(details.billerName, "A A M Childrens Academy");
assert.equal(details.billerId, "EDU001861BIH01");
assert.deepEqual(details.params, []);
assert.equal(isStoredEducationFeesBiller("EDU001861BIH01"), true);
assert.equal(isStoredEducationFeesBiller("NOT-A-SCHOOL"), false);

console.log("ok — education fees stored list");
