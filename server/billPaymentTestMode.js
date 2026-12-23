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
  testModeBbpsBillerDetails,
  testModeBbpsBillers,
  testModeBbpsMenu,
} from "../src/lib/billPaymentTestMode.js";

export function testModeBbpsGet(purpose, { category, billerId, pay2allOn } = {}) {
  if (!isBillPaymentTestMode()) return null;
  if (purpose === "bbps-menu" || purpose === "bbps-categories") {
    if (pay2allOn) return null;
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
    const cat = String(category || "")
      .trim()
      .toLowerCase();
    if (cat === "fastag") return null;
    if (pay2allOn) return null;
    return testModeBbpsBillers(category);
  }
  if (purpose === "bbps-biller") {
    const id = String(billerId || "").trim();
    if (id === "TEST-BOARD" || (!pay2allOn && id)) {
      return testModeBbpsBillerDetails(id || "TEST-BOARD", category);
    }
    return null;
  }
  return null;
}
