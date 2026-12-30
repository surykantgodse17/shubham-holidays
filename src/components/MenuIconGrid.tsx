import { NavLink } from "react-router-dom";
import { BILL_MENU_GROUPS, FINANCE_MENU_ITEMS } from "../data/billCategories";
import { billCategoryIconId, type ServiceIconId } from "../data/serviceShortcuts";
import { ServiceIconColorGlyph } from "./ServiceIconColorGlyphs";

type MenuGridItem = {
  to: string;
  label: string;
  icon: ServiceIconId;
  end?: boolean;
};

type MenuGridGroup = {
  id: string;
  heading: string;
  items: MenuGridItem[];
};

const BILL_LABELS: Record<string, string> = {
  "broadband-postpaid": "Broadband",
  gas: "Gas",
  electricity: "Electricity",
  "cable-tv": "Cable TV",
  "landline-postpaid": "Landline",
  "mobile-postpaid": "Mobile Postpaid",
  "lpg-gas": "LPG",
  water: "Water",
};

const FINANCE_ICONS: Record<string, ServiceIconId> = {
  "loan-repayment": "loan",
  insurance: "insurance",
  "credit-card": "credit-card",
  "education-fees": "education",
};

const FINANCE_LABELS: Record<string, string> = {
  "loan-repayment": "Loan Repayment",
  insurance: "Insurance",
  "credit-card": "Credit Card",
  "education-fees": "Education Fees",
};

const MENU_GRID_GROUPS: MenuGridGroup[] = [
  {
    id: "travel",
    heading: "Travel",
    items: [
      { to: "/", label: "Home", icon: "home", end: true },
      { to: "/flights", label: "Flights", icon: "flight" },
      { to: "/hotels", label: "Hotels", icon: "hotel" },
      { to: "/buses", label: "Bus", icon: "bus" },
      { to: "/bookings", label: "My bookings", icon: "bookings" },
    ],
  },
  {
    id: "recharge-bills",
    heading: "Recharge & Bill Payment",
    items: [
      { to: "/recharge", label: "Mobile", icon: "mobile-recharge", end: true },
      { to: "/recharge/dth", label: "DTH", icon: "dth" },
      { to: "/recharge/fastag", label: "FASTag", icon: "fastag" },
      { to: "/bills", label: "Bill Pay", icon: "utility-bill", end: true },
      ...BILL_MENU_GROUPS.flatMap((group) =>
        group.items.map((item) => ({
          to: item.to,
          label: (item.billSlug && BILL_LABELS[item.billSlug]) || item.label,
          icon: item.billSlug ? billCategoryIconId(item.billSlug) : ("utility-bill" as ServiceIconId),
        })),
      ),
    ],
  },
  {
    id: "finance",
    heading: "Finance",
    items: FINANCE_MENU_ITEMS.map((item) => ({
      to: item.to,
      label: FINANCE_LABELS[item.id] || item.label,
      icon: FINANCE_ICONS[item.id] || "utility-bill",
    })),
  },
];

export function MenuIconGrid({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="menu-icon-grid">
      {MENU_GRID_GROUPS.map((group) => (
        <section key={group.id} className="menu-icon-group" aria-labelledby={`menu-group-${group.id}`}>
          <h2 id={`menu-group-${group.id}`} className="menu-icon-heading">
            {group.heading}
          </h2>
          <div className="menu-icon-tiles">
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="menu-icon-tile"
                data-icon={item.icon}
                onClick={onNavigate}
              >
                <ServiceIconColorGlyph id={item.icon} className="service-icon-glyph" />
                <span className="menu-icon-label">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
