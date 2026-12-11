import { useMemo, useState } from "react";
import type { Pay2allPlan } from "../lib/rechargePlansApi";

type Props = {
  plans: Pay2allPlan[];
  categories: string[];
  selectedAmount: number | null;
  loading?: boolean;
  onSelect: (plan: Pay2allPlan) => void;
};

export function RechargePlanPicker({
  plans,
  categories,
  selectedAmount,
  loading,
  onSelect,
}: Props) {
  const cats = useMemo(() => {
    if (categories.length) return categories;
    const seen = new Set<string>();
    const out: string[] = [];
    for (const p of plans) {
      if (!seen.has(p.category)) {
        seen.add(p.category);
        out.push(p.category);
      }
    }
    return out;
  }, [categories, plans]);

  const [activeCat, setActiveCat] = useState("");
  const currentCat = activeCat && cats.includes(activeCat) ? activeCat : cats[0] || "";
  const visible = useMemo(
    () => (currentCat ? plans.filter((p) => p.category === currentCat) : plans),
    [plans, currentCat],
  );

  if (loading) {
    return <p className="recharge-hint">Loading plans…</p>;
  }
  if (!plans.length) return null;

  return (
    <div className="recharge-plan-picker">
      <h2 className="mt-125">Plans</h2>
      <p className="recharge-hint">Tap a plan to fill the amount — or type a custom amount below.</p>
      {cats.length > 1 ? (
        <div className="search-tabs recharge-plan-cats" role="tablist" aria-label="Plan category">
          {cats.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={currentCat === cat}
              className={currentCat === cat ? "is-active" : undefined}
              onClick={() => setActiveCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      ) : null}
      <div className="recharge-plans mt-085">
        {visible.map((plan) => {
          const selected = selectedAmount === plan.amount;
          return (
            <button
              key={plan.id}
              type="button"
              className={`recharge-plan${selected ? " selected" : ""}`}
              onClick={() => onSelect(plan)}
            >
              <div className="recharge-plan-top">
                <strong>
                  ₹{Number.isInteger(plan.amount) ? plan.amount : plan.amount.toFixed(2)}
                </strong>
                {plan.category ? <span className="recharge-plan-chip">{plan.category}</span> : null}
              </div>
              {plan.validity ? <span className="recharge-plan-meta">{plan.validity}</span> : null}
              {plan.data ? <span className="recharge-plan-meta">{plan.data}</span> : null}
              {plan.description ? (
                <span className="recharge-plan-benefit">{plan.description}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
