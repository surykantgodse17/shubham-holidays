import { useEffect, useState } from "react";
import { BILL_MENU_GROUPS } from "../data/billCategories";
import { ServiceIconGrid } from "../components/ServiceIconGrid";
import { billCategoryIconId, type ServiceShortcut } from "../data/serviceShortcuts";
import { fetchBbpsMenu, type BbpsMenuItem } from "../lib/bbpsApi";

/**
 * Bill Payment menu — utility bills only.
 * Finance (Loan Repayment, Insurance, Credit Card, Education Fees) is a separate top menu.
 * Mobile Prepaid, DTH, and Fastag stay on the existing Recharge flows.
 */
export function BillPaymentHub() {
  const [menu, setMenu] = useState<BbpsMenuItem[]>([]);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await fetchBbpsMenu();
      if (cancelled) return;
      setLoading(false);
      setBlocked(result.blocked);
      setError(result.error || "");
      setMenu(result.categories);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const availability = new Map(menu.map((item) => [item.slug, item]));

  function shortcutsForGroup(groupId: string) {
    const group = BILL_MENU_GROUPS.find((g) => g.id === groupId);
    if (!group) return [];
    return group.items
      .filter((item) => item.billSlug)
      .map((item) => ({
        id: billCategoryIconId(item.billSlug!),
        label: item.label,
        to: item.to,
      }));
  }

  function hintFor(item: ServiceShortcut) {
    const slug = item.to.replace(/^\/bills\//, "");
    const live = availability.get(slug);
    const available = menu.length ? Boolean(live?.available) : !blocked;
    if (available) return "Select biller → fetch bill → pay with Pi";
    if (blocked) return "Listed — service activation pending";
    return "Open to try this category";
  }

  return (
    <div className="page page-support-clear-mobile">
      <div className="shell page-hero">
        <span className="eyebrow">Bill Payment</span>
        <h1>Pay bills</h1>
        <p>Choose a category, then fetch the bill and pay with Pi.</p>
      </div>

      <div className="shell">
        {loading ? <p className="pay-note">Loading categories…</p> : null}
        {blocked ? (
          <p className="error-text">
            {error || "Service temporarily unavailable, please try again."}
          </p>
        ) : null}
        {!blocked && error ? <p className="pay-note">{error}</p> : null}

        {BILL_MENU_GROUPS.map((group) => (
          <div key={group.id} className="bill-menu-group">
            <ServiceIconGrid
              items={shortcutsForGroup(group.id)}
              headingId={`bill-group-${group.id}`}
              heading={group.label}
              variant="bill"
              getHint={hintFor}
              className="service-icons-section--bill"
            />
          </div>
        ))}
      </div>
    </div>
  );
}