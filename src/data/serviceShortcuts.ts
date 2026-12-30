export type ServiceShortcut = {
  id: string;
  label: string;
  to: string;
};

/** Home service shortcuts — Mainnet 02 customer grid (English labels). */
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