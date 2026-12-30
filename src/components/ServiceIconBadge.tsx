import { useId, type ComponentType } from "react";
import type { ServiceIconId } from "../data/serviceShortcuts";
import {
  ServiceGlyphBroadband,
  ServiceGlyphBus,
  ServiceGlyphCableTv,
  ServiceGlyphDth,
  ServiceGlyphElectricity,
  ServiceGlyphFastag,
  ServiceGlyphFlight,
  ServiceGlyphGas,
  ServiceGlyphHotel,
  ServiceGlyphLandline,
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
    <span className={`service-icon-badge${size === "menu" ? " service-icon-badge--menu" : ""}`} aria-hidden>
      <Glyph className="service-icon-glyph" paintId={paintId} />
    </span>
  );
}