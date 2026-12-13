import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BILL_CATEGORIES } from "../data/billCategories";
import { fetchBbpsMenu, type BbpsMenuItem } from "../lib/bbpsApi";

/**
 * Bill Payment menu — categories link into the shared BBPS Pi payment flow.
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
      if (result.categories.length) {
        setMenu(result.categories);
      } else {
        setMenu(
          BILL_CATEGORIES.map((c) => ({
            slug: c.slug,
            label: c.label,
            available: !result.blocked,
          })),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Bill Payment</span>
        <p className="pay-note test-only-banner" role="status">
          TEST ONLY · Testnet 02 · mock/static billers by default · no live Pay2All wallet debit.
        </p>
        <h1>Pay utility bills</h1>
        <p>
          Broadband, gas, electricity, cable TV, landline, mobile postpaid, LPG, and water — fetch
          your bill, pay with Pi (sandbox), then we complete it after admin approval. For TEST
          purposes only.
        </p>
      </div>

      <div className="shell">
        {loading ? <p className="pay-note">Loading categories…</p> : null}
        {blocked ? (
          <p className="error-text">
            {error ||
              "Pay2All BBPS is not available on this account yet. Categories stay listed; operator lists unlock once BBPS is activated."}
          </p>
        ) : null}
        {!blocked && error ? <p className="pay-note">{error}</p> : null}

        <div className="listing-grid mt-1">
          {menu.map((item) => {
            const fallback = BILL_CATEGORIES.find((c) => c.slug === item.slug);
            const label = item.label || fallback?.label || item.slug;
            return (
              <Link
                key={item.slug}
                to={`/bills/${item.slug}`}
                className="panel bill-category-link"
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{label}</h2>
                <p className="pay-note mt-055" style={{ marginBottom: 0 }}>
                  {item.available
                    ? "Select biller → fetch bill → pay with Pi"
                    : blocked
                      ? "Listed — BBPS activation pending"
                      : "Open to try this category"}
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
