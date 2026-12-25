/**
 * Bill Payment and Recharge TEST MODE switch (Mainnet 02).
 *
 * true  — Catalog reads still use Pay2All: categories, billers, fields, circles, and plans.
 *         Fetch, pay, status, and wallet stay blocked in the background. No wallet debit.
 *         Customer pages do not show a TEST MODE label.
 * false — restore real Pay2All fetch, pay, status, and wallet calls.
 *
 * To turn TEST MODE off later: set BILL_PAYMENT_TEST_MODE to false.
 */
export const BILL_PAYMENT_TEST_MODE = true;

export function isBillPaymentTestMode() {
  return BILL_PAYMENT_TEST_MODE === true;
}

export function isFastagBillRequest({ serviceType, category } = {}) {
  const st = String(serviceType || "")
    .trim()
    .toLowerCase();
  const cat = String(category || "")
    .trim()
    .toLowerCase();
  return (
    st === "fastag" ||
    st === "fas-tag" ||
    st === "fast-tag" ||
    cat === "fastag" ||
    cat === "fas-tag" ||
    cat === "fast-tag"
  );
}

/**
 * Skip Pay2All fetch, pay, status, and wallet while TEST MODE is on.
 * Catalog reads (categories, billers, fields, circles, plans) still use Pay2All.
 */
export function shouldSkipPay2allBillNetwork(_body = {}) {
  return isBillPaymentTestMode();
}

export function dummyBbpsFetchResult() {
  return {
    ok: true,
    statusId: 1,
    message: "Bill fetched.",
    amount: null,
    amountInr: null,
    currentBalance: null,
    dueDate: "-",
    billDate: "",
    customerName: "",
    billNumber: "",
    billPeriod: "",
    referenceId: `TESTMODE-${Date.now()}`,
    additionalInfo: [],
    testMode: true,
  };
}
