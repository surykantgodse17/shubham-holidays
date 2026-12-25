/**
 * Bill Payment TEST MODE switch (Mainnet 02).
 *
 * true  — Bill Payment uses a local catalog and dummy bill. Customer types the amount.
 *         Pay2All is not called for bill list, biller fields, fetch, pay, or wallet.
 * false — restore real Pay2All POST /bbps/fetch and POST /bbps/pay.
 *
 * Recharge (mobile, DTH, FASTag) does not use this flag.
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

/** Dummy fetch / skip Pay2All pay only for Bill Payment, never FASTag. */
export function shouldSkipPay2allBillNetwork(body = {}) {
  return isBillPaymentTestMode() && !isFastagBillRequest(body);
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

const TEST_STATES = [
  "Andhra Pradesh",
  "Delhi",
  "Gujarat",
  "Karnataka",
  "Maharashtra",
  "Tamil Nadu",
  "Uttar Pradesh",
  "West Bengal",
];

const TEST_BOARDS = [
  "State Electricity Board",
  "City Power Board",
  "Rural Electricity Board",
];

/** Local / unconfigured catalog so Bill Payment can run without Pay2All. */
export function testModeBbpsMenu({ includeFastag = true, fastagAvailable = false } = {}) {
  const categories = [
    { slug: "broadband-postpaid", label: "Broadband Postpaid" },
    { slug: "gas", label: "Gas" },
    { slug: "electricity", label: "Electricity" },
    { slug: "cable-tv", label: "Cable TV" },
    { slug: "landline-postpaid", label: "Landline Postpaid" },
    { slug: "mobile-postpaid", label: "Mobile Postpaid" },
    { slug: "lpg-gas", label: "LPG Gas" },
    { slug: "water", label: "Water" },
    { slug: "loan-repayment", label: "Loan Repayment" },
    { slug: "insurance", label: "Insurance" },
    { slug: "credit-card", label: "Credit Card" },
  ].map((c) => ({
    slug: c.slug,
    label: c.label,
    available: true,
    liveSlug: c.slug,
    liveName: c.label,
  }));
  return {
    ok: true,
    statusId: 1,
    message: "Bill payment menu.",
    blocked: false,
    blockReason: "",
    categories,
    fastag: includeFastag
      ? {
          slug: "fastag",
          label: "FASTag",
          available: Boolean(fastagAvailable),
          liveSlug: fastagAvailable ? "fastag" : "",
          liveName: fastagAvailable ? "FASTag" : "",
        }
      : null,
    liveCategories: [],
  };
}

export function testModeBbpsBillers(category) {
  const cat = String(category || "").trim() || "electricity";
  return {
    ok: true,
    statusId: 1,
    message: "1 biller(s).",
    category: cat,
    title: cat,
    billers: [{ billerId: "TEST-BOARD", billerName: "Test Board" }],
    count: 1,
  };
}

function billCategoryKey(category) {
  return String(category || "")
    .trim()
    .toLowerCase();
}

function dummyField(paramName, dataType, minLength, maxLength) {
  return {
    paramName,
    dataType,
    optional: false,
    minLength,
    maxLength,
    regex: "",
    values: [],
  };
}

const ELECTRICITY_DUMMY_PARAMS = [
  {
    paramName: "State",
    dataType: "ALPHANUMERIC",
    optional: false,
    minLength: "2",
    maxLength: "40",
    regex: "",
    values: TEST_STATES,
  },
  {
    paramName: "Board",
    dataType: "ALPHANUMERIC",
    optional: false,
    minLength: "2",
    maxLength: "80",
    regex: "",
    values: TEST_BOARDS,
  },
  dummyField("Consumer Number", "NUMERIC", "5", "20"),
];

/** Dummy biller fields. Finance categories use live Pay2All field names, not electricity fields. */
function dummyParamsForCategory(category) {
  const cat = billCategoryKey(category);
  if (cat === "credit-card") {
    return [
      dummyField("Last 4 Digits of Credit Card", "NUMERIC", "4", "4"),
      dummyField("Registered Mobile No", "NUMERIC", "10", "10"),
    ];
  }
  if (cat === "loan-repayment") {
    // Live sample: 121 Finance Private Limited.
    return [dummyField("Loan Account Number", "ALPHANUMERIC", "8", "35")];
  }
  if (cat === "insurance") {
    // Live sample: Acko General Insurance Health.
    return [dummyField("Policy Number", "ALPHANUMERIC", "10", "25")];
  }
  return ELECTRICITY_DUMMY_PARAMS;
}

export function testModeBbpsBillerDetails(billerId, category) {
  const id = String(billerId || "TEST-BOARD").trim() || "TEST-BOARD";
  return {
    ok: true,
    statusId: 1,
    message: "Biller details.",
    billerId: id,
    billerName: "Test Board",
    fetchRequirement: "MANDATORY",
    params: dummyParamsForCategory(category),
    paymentBy: "wallet",
    walletAllowed: true,
    walletLimit: null,
    gatewayLimit: null,
  };
}
