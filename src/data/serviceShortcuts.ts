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
  | "utility-bill";

export type ServiceShortcut = {
  id: ServiceIconId;
  label: string;
  to: string;
};

/** Home — full customer service grid (English labels). */
export const HOME_SERVICE_SHORTCUTS: ServiceShortcut[] = [
  { id: "flight", label: "Flight", to: "/flights" },
  { id: "bus", label: "Bus", to: "/buses" },
  { id: "hotel", label: "Hotel", to: "/hotels" },
  { id: "mobile-recharge", label: "Mobile Recharge", to: "/recharge" },
  { id: "gas", label: "Gas Booking", to: "/bills/gas" },
  { id: "dth", label: "DTH", to: "/recharge/dth" },
  { id: "electricity", label: "Electricity Bill", to: "/bills/electricity" },
  { id: "water", label: "Water Bill", to: "/bills/water" },
  { id: "fastag", label: "FASTag", to: "/recharge/fastag" },
];

export const RECHARGE_SERVICE_SHORTCUTS: ServiceShortcut[] = [
  { id: "mobile-recharge", label: "Mobile Recharge", to: "/recharge" },
  { id: "dth", label: "DTH", to: "/recharge/dth" },
  { id: "fastag", label: "FASTag", to: "/recharge/fastag" },
];

const BILL_SLUG_ICON: Record<BillCategorySlug, ServiceIconId> = {
  "broadband-postpaid": "broadband",
  gas: "gas",
  electricity: "electricity",
  "cable-tv": "cable-tv",
  "landline-postpaid": "landline",
  "mobile-postpaid": "mobile-postpaid",
  "lpg-gas": "lpg-gas",
  water: "water",
  "loan-repayment": "utility-bill",
  insurance: "utility-bill",
  "credit-card": "utility-bill",
  "education-fees": "utility-bill",
};

export function billCategoryIconId(slug: BillCategorySlug): ServiceIconId {
  return BILL_SLUG_ICON[slug];
}