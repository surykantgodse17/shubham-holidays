import type { BillCategorySlug } from "./billCategories";

export type ServiceIconId =
  | "flight"
  | "bus"
  | "hotel"
  | "mobile-recharge"
  | "gas"
  | "dth"
  | "electricity"
  | "water"
  | "fastag"
  | "broadband"
  | "cable-tv"
  | "landline"
  | "mobile-postpaid"
  | "lpg-gas"
  | "utility-bill"
  | "home"
  | "bookings"
  | "loan"
  | "insurance"
  | "credit-card"
  | "education";

export type ServiceShortcut = {
  id: ServiceIconId;
  label: string;
  to: string;
};

const BILL_SLUG_ICON: Record<BillCategorySlug, ServiceIconId> = {
  "broadband-postpaid": "broadband",
  gas: "gas",
  electricity: "electricity",
  "cable-tv": "cable-tv",
  "landline-postpaid": "landline",
  "mobile-postpaid": "mobile-postpaid",
  "lpg-gas": "lpg-gas",
  water: "water",
  "loan-repayment": "loan",
  insurance: "insurance",
  "credit-card": "credit-card",
  "education-fees": "education",
};

export function billCategoryIconId(slug: BillCategorySlug): ServiceIconId {
  return BILL_SLUG_ICON[slug];
}