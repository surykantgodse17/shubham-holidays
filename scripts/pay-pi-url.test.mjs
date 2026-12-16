import assert from "node:assert/strict";
import test from "node:test";
import { friendlyPaymentMessage } from "../src/lib/customerPaymentMessage.ts";
import { rewritePiPaymentUrl } from "../src/lib/piPaymentUrl.ts";

test("sdk payment urls are rewritten onto the existing payments function", () => {
  assert.equal(
    rewritePiPaymentUrl("https://socialchain.app/v2/payments/user_to_app"),
    "/api/payments/user_to_app",
  );
  assert.equal(
    rewritePiPaymentUrl("https://api.minepi.com/v2/v2/payments/user_to_app"),
    "/api/payments/user_to_app",
  );
  assert.equal(
    rewritePiPaymentUrl("https://socialchain.app/v2/payments/incomplete"),
    "/api/payments/incomplete",
  );
  assert.equal(rewritePiPaymentUrl("https://socialchain.app/v2/me"), null);
  assert.equal(rewritePiPaymentUrl("/api/payments/user_to_app"), null);
  assert.equal(rewritePiPaymentUrl("/api/payments/approve"), null);
});

test("axios status text never reaches the customer", () => {
  assert.equal(
    friendlyPaymentMessage(new Error("Request failed with status code 404")),
    "We couldn't start the Pi payment. Please try again.",
  );
  assert.equal(
    friendlyPaymentMessage("Pi payment cancelled."),
    "Pi payment cancelled.",
  );
  assert.equal(
    friendlyPaymentMessage("Open this app in Pi Browser to pay with Pi (Mainnet)."),
    "Open this app in Pi Browser to pay with Pi (Mainnet).",
  );
  assert.doesNotMatch(friendlyPaymentMessage("Pay2All wallet inactive"), /pay2all/i);
});
