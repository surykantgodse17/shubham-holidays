/**
 * Education Fees picker place line. No network and no invented city.
 * Run: node scripts/test-education-fees-place-line.mjs
 */
import assert from "node:assert/strict";
import { formatEducationFeesPlaceLine } from "../src/lib/educationFeesPlace.ts";
import { storedEducationFeesBillers } from "../server/educationFeesBillers.js";

assert.equal(formatEducationFeesPlaceLine("IND-UTT-Udham Singh Nagar"), "IND - UTT - Udham Singh Nagar");
assert.equal(formatEducationFeesPlaceLine("IND-BIH-Katihar"), "IND - BIH - Katihar");
assert.equal(formatEducationFeesPlaceLine("IND-CHH-Janjgir-champa"), "IND - CHH - Janjgir-champa");
assert.equal(formatEducationFeesPlaceLine("IND-KER"), "IND-KER");
assert.equal(formatEducationFeesPlaceLine("IND"), "IND");
assert.equal(formatEducationFeesPlaceLine("INDIA-UTP-Ghaziabad"), "INDIA-UTP-Ghaziabad");
assert.equal(formatEducationFeesPlaceLine(""), "");

const stored = storedEducationFeesBillers();
const centenary = stored.billers.find((row) => row.billerId === "EDU017960UTT01");
const academy = stored.billers.find((row) => row.billerId === "EDU001861BIH01");
assert.equal(formatEducationFeesPlaceLine(centenary.place), "IND - UTT - Udham Singh Nagar");
assert.equal(formatEducationFeesPlaceLine(academy.place), "IND - BIH - Katihar");

console.log("ok — education fees place line");
