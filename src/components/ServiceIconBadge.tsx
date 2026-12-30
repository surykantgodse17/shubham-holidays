import { useId, type ComponentType } from "react";
import type { ServiceIconId } from "../data/serviceShortcuts";
import {
  ServiceGlyphBookings,
  ServiceGlyphBroadband,
  ServiceGlyphBus,
  ServiceGlyphCableTv,
  ServiceGlyphCreditCard,
  ServiceGlyphDth,
  ServiceGlyphEducation,
  ServiceGlyphElectricity,
  ServiceGlyphFastag,
  ServiceGlyphFlight,
  ServiceGlyphGas,
  ServiceGlyphHome,
  ServiceGlyphHotel,
  ServiceGlyphInsurance,
  ServiceGlyphLandline,
  ServiceGlyphLoan,
  ServiceGlyphLpg,
  ServiceGlyphMobile,
  ServiceGlyphMobilePostpaid,
  ServiceGlyphUtilityBill,
  ServiceGlyphWater,
} from "./ServiceIconGlyphs";

const GLYPHS: Record<ServiceIconId, ComponentType<{ className?: string; paintId?: string }>> = {
  flight: ServiceGlyphFlight,
  bus: ServiceGlyphBus,
  hotel: ServiceGlyphHotel,
  "mobile-recharge": ServiceGlyphMobile,
  gas: ServiceGlyphGas,
  dth: ServiceGlyphDth,
  electricity: ServiceGlyphElectricity,
  water: ServiceGlyphWater,
  fastag: ServiceGlyphFastag,
  broadband: ServiceGlyphBroadband,
  "cable-tv": ServiceGlyphCableTv,
  landline: ServiceGlyphLandline,
  "mobile-postpaid": ServiceGlyphMobilePostpaid,
  "lpg-gas": ServiceGlyphLpg,
  "utility-bill": ServiceGlyphUtilityBill,
  home: ServiceGlyphHome,
  bookings: ServiceGlyphBookings,
  loan: ServiceGlyphLoan,
  insurance: ServiceGlyphInsurance,
  "credit-card": ServiceGlyphCreditCard,
  education: ServiceGlyphEducation,
};

export function ServiceIconBadge({
  id,
  size = "tile",
}: {
  id: ServiceIconId;
  size?: "tile" | "menu";
}) {
  const paintId = useId().replace(/:/g, "");
  const Glyph = GLYPHS[id];
  if (!Glyph) return null;
  return (
    <span
      className={`service-icon-badge${size === "menu" ? " service-icon-badge--menu" : ""}`}
      data-icon={id}
      aria-hidden
    >
      <Glyph className="service-icon-glyph" paintId={paintId} />
    </span>
  );
}