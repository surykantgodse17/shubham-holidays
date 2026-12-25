/**
 * Server helpers for Bill Payment TEST MODE.
 * The on/off switch is BILL_PAYMENT_TEST_MODE in src/lib/billPaymentTestMode.js.
 */
export {
  BILL_PAYMENT_TEST_MODE,
  dummyBbpsFetchResult,
  isBillPaymentTestMode,
  isFastagBillRequest,
  shouldSkipPay2allBillNetwork,
  testModeBbpsBillerDetails,
  testModeBbpsBillers,
  testModeBbpsMenu,
} from "../src/lib/billPaymentTestMode.js";

import {
  isBillPaymentTestMode,
  isFastagBillRequest,
  testModeBbpsBillerDetails,
  testModeBbpsBillers,
  testModeBbpsMenu,
} from "../src/lib/billPaymentTestMode.js";

export function testModeBbpsGet(purpose, { category, billerId } = {}) {
  if (!isBillPaymentTestMode()) return null;
  // FASTag stays on the live Pay2All catalog. Bill Payment does not.
  if (isFastagBillRequest({ category })) return null;
  if (purpose === "bbps-menu" || purpose === "bbps-categories") {
    const menu = testModeBbpsMenu({ includeFastag: true, fastagAvailable: false });
    if (purpose === "bbps-categories") {
      return {
        ok: true,
        statusId: 1,
        message: menu.message,
        categories: menu.categories.map((c) => ({ name: c.label, billerSlug: c.slug })),
        count: menu.categories.length,
      };
    }
    return menu;
  }
  if (purpose === "bbps-billers") {
    return testModeBbpsBillers(category);
  }
  if (purpose === "bbps-biller") {
    const id = String(billerId || "").trim() || "TEST-BOARD";
    return testModeBbpsBillerDetails(id, category);
  }
  return null;
}
