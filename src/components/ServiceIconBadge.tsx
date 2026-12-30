import { useId, type ComponentType } from "react";
import type { ServiceIconId } from "../data/serviceShortcuts";
import {
  ServiceGlyphBus,
  ServiceGlyphDth,
  ServiceGlyphElectricity,
  ServiceGlyphFastag,
  ServiceGlyphFlight,
  ServiceGlyphGas,
  ServiceGlyphHotel,
  ServiceGlyphMobile,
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
  "utility-bill": ServiceGlyphUtilityBill,
};

export function ServiceIconBadge({ id }: { id: ServiceIconId }) {
  const paintId = useId().replace(/:/g, "");
  const Glyph = GLYPHS[id];
  if (!Glyph) return null;
  return (
    <span className="service-icon-badge">
      <Glyph className="service-icon-glyph" paintId={paintId} />
    </span>
  );
}