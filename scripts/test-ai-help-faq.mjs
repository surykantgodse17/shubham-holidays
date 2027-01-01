/**
 * Support FAQ knowledge checks — no network, no invented hours or refund days.
 * Run: node --experimental-strip-types scripts/test-ai-help-faq.mjs
 */
import assert from "node:assert/strict";
import {
  CALLBACK_SUCCESS_MR,
  QUICK_CHIPS,
  replyToUserText,
  sensitiveRefuse,
} from "../src/lib/aiHelpFaq.ts";
import { BILL_PAYMENT_TEST_MODE } from "../src/lib/billPaymentTestMode.js";
import { CUSTOMER_EMAIL_PAUSED } from "../server/rechargeNotify.js";

assert.equal(BILL_PAYMENT_TEST_MODE, true);
assert.equal(CUSTOMER_EMAIL_PAUSED, true);

const invented = [
  /9:00\s*AM/i,
  /9:00\s*PM/i,
  /सकाळी\s*9/,
  /3-5/,
  /5-7/,
  /\b\d+\s*(working\s*)?days\b/i,
  /\b\d+\s*दिवस/,
  /\b\d+\s*दिन/,
];

function assertNoInvention(label, text) {
  for (const re of invented) {
    assert.equal(re.test(text), false, `${label} invented a time or day count: ${text}`);
  }
}

assertNoInvention("callback", CALLBACK_SUCCESS_MR);

const cases = [
  {
    q: "फ्लाइट बुकिंग कशी करायची?",
    lang: "mr",
    topic: "flight_booking",
    must: ["My Bookings", "ID proof"],
  },
  {
    q: "Pi पेमेंट फेल झाले तर काय करू?",
    lang: "mr",
    topic: "pi_payment_failed",
    must: ["पुन्हा पैसे भरू नका", "My Bookings", "Talk to Human"],
  },
  {
    q: "सपोर्टची वेळ काय आहे?",
    lang: "mr",
    topic: "support_timing",
    must: ["Talk to Human"],
  },
  {
    q: "रिफंड किती दिवसात येईल?",
    lang: "mr",
    topic: "refund_days",
    must: ["परतावा किती दिवसांत", "Talk to Human"],
  },
  {
    q: "फ्लाइट बुकिंग कैसे करें?",
    lang: "hi",
    topic: "flight_booking",
    must: ["My Bookings", "ID proof"],
  },
  {
    q: "Pi पेमेंट फेल हो गया तो क्या करें?",
    lang: "hi",
    topic: "pi_payment_failed",
    must: ["दोबारा भुगतान न करें", "My Bookings", "Talk to Human"],
  },
  {
    q: "सपोर्ट का समय क्या है?",
    lang: "hi",
    topic: "support_timing",
    must: ["Talk to Human"],
  },
  {
    q: "रिफंड कितने दिनों में आएगा?",
    lang: "hi",
    topic: "refund_days",
    must: ["रिफंड कितने दिनों में", "Talk to Human"],
  },
  {
    q: "How do I book a flight?",
    lang: "en",
    topic: "flight_booking",
    must: ["Open Flights", "My Bookings"],
  },
  {
    q: "Pi payment failed but Pi was deducted. What should I do?",
    lang: "en",
    topic: "pi_payment_failed",
    must: ["Do not pay again immediately", "My Bookings / My Orders", "Talk to Human"],
  },
  {
    q: "What are the support hours?",
    lang: "en",
    topic: "support_timing",
    must: ["exact support time cannot be stated here", "Talk to Human"],
  },
  {
    q: "How many working days does a refund take?",
    lang: "en",
    topic: "refund_days",
    must: ["When a refund will arrive cannot be stated here", "Talk to Human"],
  },
  {
    q: "How do I book a hotel?",
    lang: "en",
    topic: "hotel_booking",
    must: ["Open Hotels", "Voucher"],
  },
  {
    q: "How do I book a bus?",
    lang: "en",
    topic: "bus_booking",
    must: ["Open Bus", "30 minutes"],
  },
  {
    q: "How do I pay a bill?",
    lang: "en",
    topic: "bill_payment",
    must: ["consumer number", "My Orders / History"],
  },
  {
    q: "asdf qwerty unknown",
    lang: "en",
    topic: null,
    must: ["Talk to Human / Request a Call Back"],
  },
];

for (const c of cases) {
  const got = replyToUserText(c.q);
  assert.equal(got.lang, c.lang, `${c.q} lang ${got.lang}`);
  assert.equal(got.topic, c.topic, `${c.q} topic ${got.topic}`);
  for (const bit of c.must) {
    assert.equal(got.answer.includes(bit), true, `${c.q} missing ${bit}: ${got.answer}`);
  }
  assertNoInvention(c.q, got.answer);
  if (got.lang !== "en" || ["support_timing", "refund_days", "pi_payment_failed", "cancel_refund"].includes(got.topic)) {
    assert.equal(/FAQ|working days|\[\s*\]|\b\d+\s*days?\b/i.test(got.answer), false, `${c.q} stated a blank, FAQ, or day count: ${got.answer}`);
  }
}

for (const chip of QUICK_CHIPS) {
  const got = replyToUserText(chip.label);
  assert.equal(got.topic, chip.topic, `chip ${chip.label} -> ${got.topic}`);
  assertNoInvention(chip.label, got.answer);
}

assert.equal(sensitiveRefuse("en").includes("passphrase"), true);
assert.equal(sensitiveRefuse("en").includes("OTP"), true);
assert.equal(sensitiveRefuse("en").includes("password"), true);
assert.equal(/FAQ/i.test(sensitiveRefuse("en")), false);
assert.equal(sensitiveRefuse("en").includes("Talk to Human / Request a Call Back"), true);

console.log("ok — support FAQ knowledge");
