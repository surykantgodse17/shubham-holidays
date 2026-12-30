import { Link } from "react-router-dom";
import type { ServiceIconId, ServiceShortcut } from "../data/serviceShortcuts";
import { ServiceIconBadge } from "./ServiceIconBadge";

type ServiceIconGridProps = {
  items: ServiceShortcut[];
  headingId?: string;
  heading?: string;
  className?: string;
  /** Card style with extra hint line (Bill Payment hub). */
  variant?: "compact" | "bill";
  getHint?: (item: ServiceShortcut) => string | undefined;
  activeId?: ServiceIconId;
};

export function ServiceIconGrid({
  items,
  headingId,
  heading,
  className = "",
  variant = "compact",
  getHint,
  activeId,
}: ServiceIconGridProps) {
  return (
    <section
      className={`service-icons-section${className ? ` ${className}` : ""}`}
      aria-labelledby={headingId}
    >
      {heading && headingId ? (
        <h2 id={headingId} className={variant === "bill" ? "bill-menu-group-title" : "sr-only"}>
          {heading}
        </h2>
      ) : null}
      <ul className="service-icon-grid">
        {items.map((item) => {
          const hint = getHint?.(item);
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={activeId === item.id ? "page" : undefined}
                className={`service-icon-tile${variant === "bill" ? " service-icon-tile--bill" : ""}${
                  activeId === item.id ? " service-icon-tile--active" : ""
                }`}
              >
                <ServiceIconBadge id={item.id} />
                <span className="service-icon-label">{item.label}</span>
                {hint ? <span className="service-icon-hint">{hint}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}