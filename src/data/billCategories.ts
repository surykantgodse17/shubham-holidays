/** Bill Payment menu — matches Pay2All BBPS category slugs when available. */
import type { MessageKey } from "../i18n/messages";

export type BillCategorySlug =
  | "broadband-postpaid"
  | "gas"
  | "electricity"
  | "cable-tv"
  | "landline-postpaid"
  | "mobile-postpaid"
  | "lpg-gas"
  | "water"
  | "loan-repayment"
  | "insurance"
  | "credit-card"
  | "education-fees";

export type BillCategory = {
  slug: BillCategorySlug;
  label: string;
  short: string;
};

export const BILL_CATEGORIES: BillCategory[] = [
  { slug: "broadband-postpaid", label: "Broadband Postpaid", short: "Broadband" },
  { slug: "gas", label: "Gas", short: "Gas" },
  { slug: "electricity", label: "Electricity", short: "Electricity" },
  { slug: "cable-tv", label: "Cable TV", short: "Cable TV" },
  { slug: "landline-postpaid", label: "Landline Postpaid", short: "Landline" },
  { slug: "mobile-postpaid", label: "Mobile Postpaid", short: "Mobile Postpaid" },
  { slug: "lpg-gas", label: "LPG Gas", short: "LPG" },
  { slug: "water", label: "Water", short: "Water" },
  { slug: "loan-repayment", label: "Loan Repayment", short: "Loan" },
  { slug: "insurance", label: "Insurance", short: "Insurance" },
  { slug: "credit-card", label: "Credit Card", short: "Credit Card" },
  { slug: "education-fees", label: "Education Fees", short: "Education Fees" },
];

export const FASTAG_SLUG = "fastag" as const;

export function billCategoryBySlug(slug: string | undefined): BillCategory | null {
  const s = String(slug || "").trim().toLowerCase();
  return BILL_CATEGORIES.find((c) => c.slug === s) || null;
}

export type BillMenuItem = {
  id: string;
  to: string;
  label: string;
  navKey: MessageKey;
  /** Set when this item opens a BBPS bill flow. */
  billSlug?: BillCategorySlug;
};

export type BillMenuGroup = {
  id: "utility";
  label: string;
  navKey: MessageKey;
  items: BillMenuItem[];
};

function billItem(slug: BillCategorySlug, label: string, navKey: MessageKey): BillMenuItem {
  return { id: slug, to: `/bills/${slug}`, label, navKey, billSlug: slug };
}

/** Bill Payment items only. Finance lives on its own top menu. */
export const BILL_MENU_GROUPS: BillMenuGroup[] = [
  {
    id: "utility",
    label: "Utility Bills",
    navKey: "nav.billsGroupUtility",
    items: [
      billItem("broadband-postpaid", "Broadband Postpaid", "nav.billsBroadband"),
      billItem("gas", "Gas", "nav.billsGas"),
      billItem("electricity", "Electricity", "nav.billsElectricity"),
      billItem("cable-tv", "Cable TV", "nav.billsCable"),
      billItem("landline-postpaid", "Landline Postpaid", "nav.billsLandline"),
      billItem("mobile-postpaid", "Mobile Postpaid", "nav.billsMobilePostpaid"),
      billItem("lpg-gas", "LPG Gas", "nav.billsLpg"),
      billItem("water", "Water", "nav.billsWater"),
    ],
  },
];

/** Finance items shown once, under the Finance top menu. */
export const FINANCE_MENU_ITEMS: BillMenuItem[] = [
  billItem("loan-repayment", "Loan Repayment", "nav.billsLoan"),
  billItem("insurance", "Insurance", "nav.billsInsurance"),
  billItem("credit-card", "Credit Card", "nav.billsCreditCard"),
  billItem("education-fees", "Education Fees", "nav.billsEducation"),
];

export const FINANCE_BILL_SLUGS: BillCategorySlug[] = FINANCE_MENU_ITEMS.flatMap((item) =>
  item.billSlug ? [item.billSlug] : [],
);

export function isFinanceBillPath(pathname: string): boolean {
  return FINANCE_BILL_SLUGS.some((slug) => pathname === `/bills/${slug}`);
}

export function isFinanceBillCategory(slug: string | undefined): boolean {
  const s = String(slug || "")
    .trim()
    .toLowerCase();
  return FINANCE_BILL_SLUGS.some((item) => item === s);
}
