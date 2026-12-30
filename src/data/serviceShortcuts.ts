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
  | "utility-bill";

export type ServiceShortcut = {
  id: ServiceIconId;
  label: string;
  to: string;
};

/** Travel only — recharge & bill shortcuts live on those hubs. */
export const HOME_TRAVEL_SHORTCUTS: ServiceShortcut[] = [
  { id: "flight", label: "Flight", to: "/flights" },
  { id: "bus", label: "Bus", to: "/buses" },
  { id: "hotel", label: "Hotel", to: "/hotels" },
];

export const RECHARGE_SERVICE_SHORTCUTS: ServiceShortcut[] = [
  { id: "mobile-recharge", label: "Mobile Recharge", to: "/recharge" },
  { id: "dth", label: "DTH", to: "/recharge/dth" },
  { id: "fastag", label: "FASTag", to: "/recharge/fastag" },
];

const BILL_SLUG_ICON: Partial<Record<BillCategorySlug, ServiceIconId>> = {
  gas: "gas",
  electricity: "electricity",
  water: "water",
  "lpg-gas": "gas",
  "mobile-postpaid": "mobile-recharge",
};

export function billCategoryIconId(slug: BillCategorySlug): ServiceIconId {
  return BILL_SLUG_ICON[slug] ?? "utility-bill";
}