/**
 * Bill Payment and Recharge TEST MODE switch (Mainnet 02).
 *
 * true  — Bill Payment, Mobile Recharge, DTH Recharge, and FASTag use local data.
 *         Pay2All is not called for lists, fields, plans, circles, fetch, pay, status, or wallet.
 *         Customer pages do not show a TEST MODE label. The block stays on in the background.
 * false — restore real Pay2All catalog, plan, fetch, pay, status, and wallet calls.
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
 * Skip Pay2All for bill and recharge network calls while TEST MODE is on.
 * Covers Bill Payment and FASTag. Mobile and DTH use the same flag for plans, pay, status, and wallet.
 */
export function shouldSkipPay2allBillNetwork(_body = {}) {
  return isBillPaymentTestMode();
}

const LOCAL_CIRCLES = [
  "Maharashtra & Goa",
  "Delhi NCR",
  "Mumbai",
  "Kolkata",
  "Chennai",
  "Karnataka",
  "Andhra Pradesh & Telangana",
  "Gujarat",
  "Rajasthan",
  "Uttar Pradesh (East)",
  "Uttar Pradesh (West)",
  "Madhya Pradesh & Chhattisgarh",
  "Bihar & Jharkhand",
  "Punjab",
  "Haryana",
  "Kerala",
  "Tamil Nadu",
  "West Bengal",
  "Assam",
  "North East",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Orissa",
  "All India / Other",
];

const LOCAL_PLANS = {
  1: [
    { id: "local-airtel-199", amount: 199, validity: "28 days", description: "Light data pack", data: "2 GB total", category: "Popular" },
    { id: "local-airtel-349", amount: 349, validity: "28 days", description: "Unlimited calls and daily data", data: "1.5 GB/day", category: "Popular" },
    { id: "local-airtel-399", amount: 399, validity: "28 days", description: "Unlimited data pack", data: "Unlimited", category: "Popular" },
  ],
  2: [
    { id: "local-jio-299", amount: 299, validity: "28 days", description: "Value pack", data: "1.5 GB/day", category: "Popular" },
    { id: "local-jio-349", amount: 349, validity: "28 days", description: "Unlimited calls and daily data", data: "2 GB/day", category: "Popular" },
    { id: "local-jio-399", amount: 399, validity: "28 days", description: "Entertainment pack", data: "2.5 GB/day", category: "Popular" },
  ],
  3: [
    { id: "local-vi-349", amount: 349, validity: "28 days", description: "Popular pack", data: "1.5 GB/day", category: "Popular" },
    { id: "local-vi-365", amount: 365, validity: "28 days", description: "Daily data pack", data: "2 GB/day", category: "Popular" },
    { id: "local-vi-398", amount: 398, validity: "28 days", description: "Unlimited data pack", data: "Unlimited", category: "Popular" },
  ],
  4: [
    { id: "local-bsnl-199", amount: 199, validity: "28 days", description: "Value pack", data: "2 GB total", category: "Popular" },
    { id: "local-bsnl-347", amount: 347, validity: "28 days", description: "Unlimited calls and daily data", data: "2 GB/day", category: "Popular" },
    { id: "local-bsnl-397", amount: 397, validity: "54 days", description: "Long validity pack", data: "2 GB/day", category: "Popular" },
  ],
  5: [
    { id: "local-tataplay-200", amount: 200, validity: "30 days", description: "Monthly pack", data: "", category: "Popular" },
    { id: "local-tataplay-350", amount: 350, validity: "30 days", description: "Family pack", data: "", category: "Popular" },
  ],
  6: [
    { id: "local-airteldth-200", amount: 200, validity: "30 days", description: "Monthly pack", data: "", category: "Popular" },
    { id: "local-airteldth-350", amount: 350, validity: "30 days", description: "Family pack", data: "", category: "Popular" },
  ],
  7: [
    { id: "local-dishtv-200", amount: 200, validity: "30 days", description: "Monthly pack", data: "", category: "Popular" },
    { id: "local-dishtv-350", amount: 350, validity: "30 days", description: "Family pack", data: "", category: "Popular" },
  ],
  8: [
    { id: "local-d2h-200", amount: 200, validity: "30 days", description: "Monthly pack", data: "", category: "Popular" },
    { id: "local-d2h-350", amount: 350, validity: "30 days", description: "Family pack", data: "", category: "Popular" },
  ],
  9: [
    { id: "local-sundirect-200", amount: 200, validity: "30 days", description: "Monthly pack", data: "", category: "Popular" },
    { id: "local-sundirect-350", amount: 350, validity: "30 days", description: "Family pack", data: "", category: "Popular" },
  ],
};

/** Local telecom circles for Mobile Recharge while TEST MODE is on. */
export function testModeRechargeCircles() {
  const circles = LOCAL_CIRCLES.map((name, index) => ({
    circleId: index + 1,
    name,
  }));
  return {
    ok: true,
    statusId: 1,
    message: `${circles.length} circle(s).`,
    circles,
    count: circles.length,
  };
}

/**
 * Local recharge plans while TEST MODE is on.
 * Mobile needs provider_id; circle_id is accepted and ignored.
 * DTH needs provider_id only.
 */
export function testModeRechargePlans({ providerId, circleId } = {}) {
  const pid = Number(providerId);
  if (!Number.isFinite(pid) || pid <= 0) {
    const err = new Error("provider_id is required.");
    err.status = 400;
    throw err;
  }
  const plans = (LOCAL_PLANS[pid] || LOCAL_PLANS[2]).map((plan) => ({ ...plan }));
  const categories = [];
  for (const plan of plans) {
    if (!categories.includes(plan.category)) categories.push(plan.category);
  }
  const cid = circleId != null && circleId !== "" ? Number(circleId) : null;
  return {
    ok: plans.length > 0,
    statusId: 1,
    message: `${plans.length} plan(s) found.`,
    providerId: pid,
    providerName: "",
    type: pid >= 5 ? "dth" : "mobile",
    circleId: Number.isFinite(cid) && cid > 0 ? cid : null,
    circleName: null,
    categories,
    plans,
    count: plans.length,
  };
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
  if (cat === "fastag" || cat === "fas-tag" || cat === "fast-tag") {
    return [dummyField("Vehicle Number", "ALPHANUMERIC", "6", "12")];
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
