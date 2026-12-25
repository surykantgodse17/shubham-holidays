/**
 * Server helpers for Bill Payment and Recharge TEST MODE.
 * The on/off switch is BILL_PAYMENT_TEST_MODE in src/lib/billPaymentTestMode.js.
 * Catalog reads stay on Pay2All. TEST MODE blocks fetch, pay, status, and wallet.
 */
export {
  BILL_PAYMENT_TEST_MODE,
  dummyBbpsFetchResult,
  isBillPaymentTestMode,
  isFastagBillRequest,
  shouldSkipPay2allBillNetwork,
} from "../src/lib/billPaymentTestMode.js";

/** Catalog reads stay on Pay2All. TEST MODE only blocks fetch, pay, status, and wallet. */
export function testModeBbpsGet() {
  return null;
}
