/**
 * Bill Payment TEST MODE switch (Mainnet 02).
 *
 * true  — Fetch Bill returns a dummy bill; customer types the amount.
 *         Real Pay2All bill fetch and bill payment are skipped.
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

function isCreditCardBillCategory(category) {
  return String(category || "")
    .trim()
    .toLowerCase() === "credit-card";
}

/** Dummy biller fields. Credit card uses the live Pay2All field names, not electricity fields. */
export function testModeBbpsBillerDetails(billerId, category) {
  const id = String(billerId || "TEST-BOARD").trim() || "TEST-BOARD";
  const creditCard = isCreditCardBillCategory(category);
  return {
    ok: true,
    statusId: 1,
    message: "Biller details.",
    billerId: id,
    billerName: "Test Board",
    fetchRequirement: "MANDATORY",
    params: creditCard
      ? [
          {
            paramName: "Last 4 Digits of Credit Card",
            dataType: "NUMERIC",
            optional: false,
            minLength: "4",
            maxLength: "4",
            regex: "",
            values: [],
          },
          {
            paramName: "Registered Mobile No",
            dataType: "NUMERIC",
            optional: false,
            minLength: "10",
            maxLength: "10",
            regex: "",
            values: [],
          },
        ]
      : [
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
          {
            paramName: "Consumer Number",
            dataType: "NUMERIC",
            optional: false,
            minLength: "5",
            maxLength: "20",
            regex: "",
            values: [],
          },
        ],
    paymentBy: "wallet",
    walletAllowed: true,
    walletLimit: null,
    gatewayLimit: null,
  };
}
