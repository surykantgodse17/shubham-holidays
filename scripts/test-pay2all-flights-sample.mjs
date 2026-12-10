/**
 * Local check: Pay2All flight search returns labelled sample on 403 / missing token.
 */
import {
  buildSampleFlightResults,
  searchPay2allFlights,
} from "../server/pay2allFlights.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const sample = buildSampleFlightResults({
  from: "DEL",
  to: "BOM",
  date: "2026-09-25",
  cabinClass: "Economy",
  adults: 1,
});
assert(sample.source === "sample", "sample source");
assert(sample.flights.length >= 2, "sample flights");
assert(sample.flights.every((f) => f.sample), "sample flags");
assert(/sample|subscription/i.test(sample.message), "sample message");

async function mock403() {
  return {
    ok: false,
    status: 403,
    async text() {
      return JSON.stringify({ message: "FLIGHTS subscription required" });
    },
    async json() {
      return { message: "FLIGHTS subscription required" };
    },
  };
}

process.env.PAY2ALL_API_TOKEN = "test-token-not-real";
const blocked = await searchPay2allFlights(
  { from: "DEL", to: "BOM", date: "2026-09-25", adults: 1, cabinClass: "Economy" },
  { fetchImpl: mock403 },
);
assert(blocked.source === "sample", "403 → sample");
assert(blocked.subscriptionRequired === true, "subscriptionRequired");
assert(blocked.flights.length >= 1, "403 sample rows");
assert(!JSON.stringify(blocked).includes("test-token"), "token not leaked");

console.log("ok: pay2all flights sample/403 fallback");
