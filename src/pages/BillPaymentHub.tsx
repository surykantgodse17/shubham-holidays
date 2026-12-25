import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BILL_MENU_GROUPS } from "../data/billCategories";
import { fetchBbpsMenu, type BbpsMenuItem } from "../lib/bbpsApi";
import { isBillPaymentTestMode } from "../lib/billPaymentTestMode";

/**
 * Bill Payment menu — grouped categories from the typed Mainnet 02 list.
 * Recharge items open the existing Mobile / DTH / FASTag flows.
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

  return (
    <div className="page">
      <div className="shell page-hero">
        {isBillPaymentTestMode() ? <p className="test-mode-label">TEST MODE</p> : null}
        <span className="eyebrow">Bill Payment</span>
        <h1>Pay bills and recharge</h1>
        <p>
          Recharge, utility bills, and finance payments. Choose a category, then continue with the
          matching flow and pay with Pi.
        </p>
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
          <section key={group.id} className="bill-menu-group" aria-labelledby={`bill-group-${group.id}`}>
            <h2 id={`bill-group-${group.id}`} className="bill-menu-group-title">
              {group.label}
            </h2>
            <div className="listing-grid">
              {group.items.map((item) => {
                const live = item.billSlug ? availability.get(item.billSlug) : null;
                const available = item.billSlug
                  ? menu.length
                    ? Boolean(live?.available)
                    : !blocked
                  : true;
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    className="panel bill-category-link"
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <h3 style={{ margin: 0, fontSize: "1.15rem" }}>{item.label}</h3>
                    <p className="pay-note mt-055" style={{ marginBottom: 0 }}>
                      {item.billSlug
                        ? available
                          ? "Select biller → fetch bill → pay with Pi"
                          : blocked
                            ? "Listed — service activation pending"
                            : "Open to try this category"
                        : "Open this recharge flow"}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
