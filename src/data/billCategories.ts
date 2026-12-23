/** Bill Payment menu — matches Pay2All BBPS category slugs when available. */
export type BillCategorySlug =
  | "broadband-postpaid"
  | "gas"
  | "electricity"
  | "cable-tv"
  | "landline-postpaid"
  | "mobile-postpaid"
  | "lpg-gas"
  | "water"
  | "credit-card";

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
  { slug: "credit-card", label: "Credit Card", short: "Credit Card" },
];

export const FASTAG_SLUG = "fastag" as const;

export function billCategoryBySlug(slug: string | undefined): BillCategory | null {
  const s = String(slug || "").trim().toLowerCase();
  return BILL_CATEGORIES.find((c) => c.slug === s) || null;
}
