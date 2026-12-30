import { ServiceIconGrid } from "./ServiceIconGrid";
import { HOME_TRAVEL_SHORTCUTS } from "../data/serviceShortcuts";

export function HomeServiceIcons() {
  return (
    <div className="shell service-icons-home-wrap">
      <ServiceIconGrid items={HOME_TRAVEL_SHORTCUTS} headingId="home-services-heading" heading="Services" />
    </div>
  );
}