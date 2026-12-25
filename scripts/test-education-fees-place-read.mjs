/**
 * Preview-only Education Fees place read. Mock Pay2All. No token printed.
 * Run: node scripts/test-education-fees-place-read.mjs
 */
import assert from "node:assert/strict";
import {
  educationFeesPlaceReadAllowed,
  educationFeesPlaceReadCallCount,
  readEducationFeesPlacesOnce,
  resetEducationFeesPlaceReadForTests,
} from "../server/educationFeesPlaceRead.js";
import { storedEducationFeesBillers } from "../server/educationFeesBillers.js";

assert.equal(educationFeesPlaceReadAllowed({ vercelEnv: "preview", headerValue: "one-time" }), true);
assert.equal(educationFeesPlaceReadAllowed({ vercelEnv: "production", headerValue: "one-time" }), false);
assert.equal(educationFeesPlaceReadAllowed({ vercelEnv: "preview", headerValue: "" }), false);
assert.equal(educationFeesPlaceReadAllowed({ vercelEnv: "", headerValue: "one-time" }), false);
assert.equal(educationFeesPlaceReadAllowed({}), false);

const previousToken = process.env.PAY2ALL_API_TOKEN;
process.env.PAY2ALL_API_TOKEN = "test-token-not-real";
resetEducationFeesPlaceReadForTests();

let calls = 0;
async function fetchImpl(url) {
  calls += 1;
  const href = String(url);
  if (href.includes("/bbps/categories")) {
    return new Response(
      JSON.stringify({
        status_id: 1,
        message: "Request successful.",
        data: [{ name: "Education Fees", billerSlug: "education-fees" }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }
  if (href.includes("/bbps/billers")) {
    return new Response(
      JSON.stringify({
        status_id: 1,
        message: "Request successful.",
        data: {
          title: "Education Fees",
          billers: [
            {
              billerId: "EDU017960UTT01",
              billerName: "5Th Centenary School",
              billerCoverage: "IND - UTT - Udham Singh Nagar",
              country: "IND",
              state: "UTT",
              city: "Udham Singh Nagar",
            },
          ],
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }
  return new Response(JSON.stringify({ status_id: 2, message: "unexpected" }), { status: 404 });
}

const first = await readEducationFeesPlacesOnce({ fetchImpl });
assert.equal(first.ok, true);
assert.equal(first.cached, false);
assert.equal(first.billers[0].billerCoverage, "IND - UTT - Udham Singh Nagar");
assert.equal(first.billers[0].place, "IND - UTT - Udham Singh Nagar");
assert.equal(first.billers[0].city, "Udham Singh Nagar");
assert.ok(first.keptFields.includes("place"));
assert.equal(JSON.stringify(first).includes("test-token-not-real"), false);
const callsAfterFirst = calls;
assert.ok(callsAfterFirst >= 1);
assert.equal(educationFeesPlaceReadCallCount(), 1);

const second = await readEducationFeesPlacesOnce({ fetchImpl });
assert.equal(second.ok, true);
assert.equal(second.cached, true);
assert.equal(calls, callsAfterFirst);
assert.equal(educationFeesPlaceReadCallCount(), 1);

const stored = storedEducationFeesBillers();
assert.equal(stored.stored, true);
assert.equal(stored.billers[0].place, "IND-UTT-Udham Singh Nagar");

if (previousToken == null) delete process.env.PAY2ALL_API_TOKEN;
else process.env.PAY2ALL_API_TOKEN = previousToken;

console.log("ok — education fees preview place read");
