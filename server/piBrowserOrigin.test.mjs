import assert from "node:assert/strict";
import { requireAppOriginWeb } from "./security.js";

function check(headers) {
  const request = new Request("https://shubham-holidays.com/api/session", {
    method: "POST",
    headers: {
      host: "shubham-holidays.com",
      "x-requested-with": "ShubhamHolidays",
      ...headers,
    },
  });
  return requireAppOriginWeb(request);
}

const piNone = check({
  origin: "https://shubham-holidays.com",
  referer: "https://shubham-holidays.com/",
  "sec-fetch-site": "none",
  "sec-fetch-mode": "cors",
  "sec-fetch-dest": "empty",
});
assert.equal(piNone, null, "Sec-Fetch-Site none with our origin is allowed");

const piOmit = check({});
assert.equal(piOmit, null, "Pi Browser POST with no Origin or Referer is allowed");

const piNull = check({ origin: "null" });
assert.equal(piNull, null, "Origin null without a foreign referer is allowed");

const cross = check({
  origin: "https://evil.example",
  "sec-fetch-site": "cross-site",
  "sec-fetch-mode": "cors",
  "sec-fetch-dest": "empty",
});
assert.ok(cross, "cross-site origin is rejected");

const chrome = check({
  origin: "https://shubham-holidays.com",
  referer: "https://shubham-holidays.com/",
  "sec-fetch-site": "same-origin",
  "sec-fetch-mode": "cors",
  "sec-fetch-dest": "empty",
});
assert.equal(chrome, null, "normal Chrome fetch stays allowed");

console.log("pi browser origin checks ok");
