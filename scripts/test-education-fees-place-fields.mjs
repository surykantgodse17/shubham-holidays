/**
 * Education Fees sanitizer keeps real place fields from a catalog envelope.
 * Does not call Pay2All and does not invent places.
 * Run: node scripts/test-education-fees-place-fields.mjs
 */
import assert from "node:assert/strict";
import { sanitizeBbpsBillersEnvelope } from "../server/pay2all.js";
import {
  educationFeesPlaceFromFields,
  storedEducationFeesBillers,
} from "../server/educationFeesBillers.js";

const education = sanitizeBbpsBillersEnvelope(
  {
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
        {
          billerId: "EDU001861BIH01",
          billerName: "A A M Childrens Academy",
        },
      ],
    },
  },
  "education-fees",
);

assert.equal(education.billers[0].billerId, "EDU017960UTT01");
assert.equal(education.billers[0].billerCoverage, "IND - UTT - Udham Singh Nagar");
assert.equal(education.billers[0].country, "IND");
assert.equal(education.billers[0].state, "UTT");
assert.equal(education.billers[0].city, "Udham Singh Nagar");
assert.equal(education.billers[0].place, "IND - UTT - Udham Singh Nagar");
assert.equal(education.billers[1].place, undefined);
assert.deepEqual(Object.keys(education.billers[1]).sort(), ["billerId", "billerName"]);

const electricity = sanitizeBbpsBillersEnvelope(
  {
    status_id: 1,
    data: {
      title: "Electricity",
      billers: [
        {
          billerId: "ELEC1",
          billerName: "Example Board",
          billerCoverage: "IND - MAH - Pune",
          city: "Pune",
        },
      ],
    },
  },
  "electricity",
);
assert.deepEqual(electricity.billers[0], { billerId: "ELEC1", billerName: "Example Board" });

assert.equal(
  educationFeesPlaceFromFields({ billerId: "EDU017960UTT01", billerName: "5Th Centenary School" }),
  "",
);
assert.equal(
  educationFeesPlaceFromFields({ country: "IND", state: "BIH", city: "Katihar" }),
  "IND - BIH - Katihar",
);

const stored = storedEducationFeesBillers();
assert.equal(stored.stored, true);
assert.equal(stored.count, 20000);
assert.equal(stored.billers[0].place, "IND-UTT-Udham Singh Nagar");
assert.equal(stored.billers[2].place, "IND-BIH-Katihar");

console.log("ok — education fees place fields");
