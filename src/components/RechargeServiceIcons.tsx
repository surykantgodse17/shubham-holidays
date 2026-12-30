import { ServiceIconGrid } from "./ServiceIconGrid";
import { RECHARGE_SERVICE_SHORTCUTS, type ServiceIconId } from "../data/serviceShortcuts";

type RechargeServiceIconsProps = {
  activeId: ServiceIconId;
};

export function RechargeServiceIcons({ activeId }: RechargeServiceIconsProps) {
  return (
    <div className="shell service-icons-recharge-wrap">
      <ServiceIconGrid
        items={RECHARGE_SERVICE_SHORTCUTS}
        headingId="recharge-services-heading"
        heading="Recharge services"
        className="service-icons-section--recharge"
        activeId={activeId}
      />
    </div>
  );
}