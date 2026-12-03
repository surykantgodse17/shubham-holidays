import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  formatINR,
  rechargeOperators,
  rechargePlans,
  type RechargeOperatorId,
} from "../data/mock";
import { formatPiUsdRate, isPiSandbox } from "../lib/pi";
import { setCart } from "../lib/storage";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

const MOBILE_RE = /^[6-9]\d{9}$/;

export function MobileRecharge() {
  const navigate = useNavigate();
  const [operator, setOperator] = useState<RechargeOperatorId>("jio");
  const [mobile, setMobile] = useState("");
  const [planId, setPlanId] = useState("rc-jio-349");
  const [error, setError] = useState("");

  const plans = useMemo(
    () => rechargePlans.filter((p) => p.operator === operator),
    [operator],
  );

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === planId) || plans[0] || null,
    [plans, planId],
  );

  const opMeta = rechargeOperators.find((o) => o.id === operator)!;

  function onPickOperator(next: RechargeOperatorId) {
    setOperator(next);
    setError("");
    const first = rechargePlans.find((p) => p.operator === next);
    if (first) setPlanId(first.id);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const digits = mobile.replace(/\D/g, "");
    if (!MOBILE_RE.test(digits)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!selectedPlan) {
      setError("Choose a recharge plan.");
      return;
    }
    const displayOp =
      opMeta.id === "vodafone" ? "Vi (Vodafone)" : opMeta.name;
    setCart({
      kind: "recharge",
      id: selectedPlan.id,
      title: `${displayOp} prepaid · ${formatINR(selectedPlan.amount)}`,
      subtitle: `${digits} · ${selectedPlan.label} · ${selectedPlan.validity} · ${selectedPlan.data}`,
      amount: selectedPlan.amount,
      meta: {
        guest: digits,
        email: "recharge@shubhamholidays.local",
        phone: digits,
        operator: displayOp,
        planLabel: selectedPlan.label,
        validity: selectedPlan.validity,
        data: selectedPlan.data,
        sms: selectedPlan.sms,
        calls: selectedPlan.calls,
        circle: selectedPlan.circle,
        benefits: selectedPlan.benefits,
        guests: "1",
      },
    });
    navigate("/checkout");
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">मोबाइल रिचार्ज · Prepaid</span>
        <h1>Mobile Recharge</h1>
        <p>
          Current India prepaid popular packs for Airtel, Vi (Vodafone), and Jio
          — amounts, validity, data, SMS, and key benefits. Pay with{" "}
          {isPiSandbox() ? "Test Pi" : "Pi"} at GCV {formatPiUsdRate()}.
        </p>
        <Steps
          items={[
            { label: "Operator", state: "active" },
            { label: "Plan", state: "todo" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell book-layout">
        <form className="panel" onSubmit={onSubmit}>
          <h2>Operator</h2>
          <div
            className="search-tabs recharge-ops"
            role="tablist"
            aria-label="Mobile operator"
          >
            {rechargeOperators.map((op) => (
              <button
                key={op.id}
                type="button"
                role="tab"
                aria-selected={operator === op.id}
                className={`recharge-op recharge-op-${op.id}`}
                onClick={() => onPickOperator(op.id)}
              >
                <span className="recharge-op-short">{op.shortName}</span>
                <span className="recharge-op-name">{op.name}</span>
              </button>
            ))}
          </div>

          <div className="form-grid mt-125">
            <div className="field full">
              <label htmlFor="mobile">Mobile number</label>
              <input
                id="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit prepaid number"
                maxLength={10}
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setError("");
                }}
                required
              />
            </div>
          </div>

          <h2 className="mt-125">Popular plans</h2>
          <p className="recharge-circle-note">
            Maharashtra &amp; Goa / all-India popular packs · Dec 2026 public
            tariffs · demo catalog (no live operator top-up yet)
          </p>
          <div className="recharge-plans" role="listbox" aria-label="Recharge amount">
            {plans.map((plan) => {
              const selected = selectedPlan?.id === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`recharge-plan${selected ? " selected" : ""}`}
                  onClick={() => {
                    setPlanId(plan.id);
                    setError("");
                  }}
                >
                  <div className="recharge-plan-top">
                    <strong>{formatINR(plan.amount)}</strong>
                    <span className="recharge-plan-chip">{plan.label}</span>
                  </div>
                  <span className="recharge-plan-meta">
                    {plan.validity} · {plan.data}
                  </span>
                  <span className="recharge-plan-meta">
                    {plan.calls} · {plan.sms}
                  </span>
                  <span className="recharge-plan-benefit">{plan.benefits}</span>
                  <span className="recharge-plan-circle">{plan.circle}</span>
                </button>
              );
            })}
          </div>

          {error && <p className="error-text">{error}</p>}

          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary">
              Continue to payment
            </button>
          </div>
        </form>

        <aside className="panel">
          <h2>Summary</h2>
          <div className="summary-row">
            <span>Operator</span>
            <span>{opMeta.id === "vodafone" ? "Vi (Vodafone)" : opMeta.name}</span>
          </div>
          <div className="summary-row">
            <span>Number</span>
            <span>{mobile.length === 10 ? mobile : "—"}</span>
          </div>
          <div className="summary-row">
            <span>Plan</span>
            <span>{selectedPlan ? selectedPlan.label : "—"}</span>
          </div>
          <div className="summary-row">
            <span>Validity</span>
            <span>{selectedPlan ? selectedPlan.validity : "—"}</span>
          </div>
          <div className="summary-row">
            <span>Data</span>
            <span>{selectedPlan ? selectedPlan.data : "—"}</span>
          </div>
          <div className="summary-row">
            <span>SMS</span>
            <span>{selectedPlan ? selectedPlan.sms : "—"}</span>
          </div>
          <div className="summary-row">
            <span>Calls</span>
            <span>{selectedPlan ? selectedPlan.calls : "—"}</span>
          </div>
          <div className="summary-row">
            <span>Circle</span>
            <span>{selectedPlan ? selectedPlan.circle : "—"}</span>
          </div>
          <div className="summary-row">
            <span>Amount</span>
            <span>{selectedPlan ? formatINR(selectedPlan.amount) : "—"}</span>
          </div>
          {selectedPlan ? (
            <>
              <p className="recharge-summary-benefits">{selectedPlan.benefits}</p>
              <PiGcvPrice inr={selectedPlan.amount} className="pi-gcv-price pi-gcv-price--end" />
            </>
          ) : null}
          <p className="pay-note mt-085">
            Public tariff catalog for Mainnet demo. Checkout uses the same Pi
            payment flow as bookings — no real telecom top-up until an operator
            API is connected. Confirm the pack in your operator app before
            relying on benefits.
          </p>
        </aside>
      </div>
    </div>
  );
}
