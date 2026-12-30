import type { ComponentType } from "react";
import { Link } from "react-router-dom";
import { HOME_SERVICE_SHORTCUTS } from "../data/serviceShortcuts";
import {
  ServiceGlyphBus,
  ServiceGlyphDth,
  ServiceGlyphElectricity,
  ServiceGlyphFastag,
  ServiceGlyphFlight,
  ServiceGlyphGas,
  ServiceGlyphHotel,
  ServiceGlyphMobile,
  ServiceGlyphWater,
} from "./ServiceIconGlyphs";

const GLYPHS: Record<string, ComponentType<{ className?: string }>> = {
  flight: ServiceGlyphFlight,
  bus: ServiceGlyphBus,
  hotel: ServiceGlyphHotel,
  "mobile-recharge": ServiceGlyphMobile,
  gas: ServiceGlyphGas,
  dth: ServiceGlyphDth,
  electricity: ServiceGlyphElectricity,
  water: ServiceGlyphWater,
  fastag: ServiceGlyphFastag,
};

export function HomeServiceIcons() {
  return (
    <section className="section shell service-icons-section" aria-labelledby="home-services-heading">
      <h2 id="home-services-heading" className="sr-only">
        Services
      </h2>
      <ul className="service-icon-grid">
        {HOME_SERVICE_SHORTCUTS.map(({ id, label, to }) => {
          const Glyph = GLYPHS[id];
          return (
            <li key={id}>
              <Link to={to} className="service-icon-tile">
                <span className="service-icon-badge">
                  {Glyph ? <Glyph className="service-icon-glyph" /> : null}
                </span>
                <span className="service-icon-label">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}