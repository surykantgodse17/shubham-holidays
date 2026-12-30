import { ServiceIconGrid } from "./ServiceIconGrid";
import { HOME_SERVICE_SHORTCUTS } from "../data/serviceShortcuts";

export function HomeServiceIcons() {
  return (
    <section className="section shell service-icons-home-wrap">
      <ServiceIconGrid items={HOME_SERVICE_SHORTCUTS} headingId="home-services-heading" heading="Services" />
    </section>
  );
}