import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  rechargeOperators,
  type RechargeOperatorId,
} from "../data/mock";
import { formatCatalogPi, formatPiUsdRate, isPiSandbox } from "../lib/pi";
import { setCart } from "../lib/storage";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

const MOBILE_RE = /^[6-9]\d{9}$/;
const AMOUNT_MIN = 10;
const AMOUNT_MAX = 10000;

const OPERATOR_SLUG: Record<RechargeOperatorId, string> = {
  airtel: "airtel",
  vodafone: "vi",
  jio: "jio",
};

function companyName(id: RechargeOperatorId, name: string) {
  return id === "vodafone" ? "Vi (Vodafone)" : name;
}

function parseAmount(raw: string) {
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const amount = Number(raw);
  if (!Number.isInteger(amount) || amount < AMOUNT_MIN || amount > AMOUNT_MAX) return null;
  return amount;
}

export function MobileRecharge() {
  const navigate = useNavigate();
  const [operator, setOperator] = useState<RechargeOperatorId>("jio");
  const [mobile, setMobile] = useState("");
  const [amountInput, setAmountInput] = useState("200");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  const amount = useMemo(() => parseAmount(amountInput), [amountInput]);
  const opMeta = rechargeOperators.find((o) => o.id === operator)!;
  const displayOp = companyName(opMeta.id, opMeta.name);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const digits = mobile.replace(/\D/g, "");
    if (!MOBILE_RE.test(digits)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (amount == null) {
      setError(`Enter a recharge amount from ${AMOUNT_MIN} to ${AMOUNT_MAX} (Pi at checkout).`);
      return;
    }
    if (!confirmed) {
      setError("Tick “I have checked the plan and amount” before recharge.");
      return;
    }
    setCart({
      kind: "recharge",
      id: `rc-${OPERATOR_SLUG[operator]}-${amount}`,
      title: `${displayOp} prepaid · ${formatCatalogPi(amount)}`,
      subtitle: `${digits} · Custom amount`,
      amount,
      meta: {
        guest: digits,
        email: "recharge@shubhamholidays.local",
        phone: digits,
        operator: displayOp,
        planLabel: "Custom amount",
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
          Choose the mobile company and enter the recharge amount. Check the plan
          and validity with that company — plans keep changing. Pay with{" "}
          {isPiSandbox() ? "Test Pi" : "Pi"} at GCV {formatPiUsdRate()}.
        </p>
        <Steps
          items={[
            { label: "Company", state: "active" },
            { label: "Amount", state: "todo" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell book-layout">
        <form className="panel" onSubmit={onSubmit}>
          <h2>Mobile company</h2>
          <div
            className="search-tabs recharge-ops"
            role="tablist"
            aria-label="Mobile company"
          >
            {rechargeOperators.map((op) => (
              <button
                key={op.id}
                type="button"
                role="tab"
                aria-selected={operator === op.id}
                className={`recharge-op recharge-op-${op.id}`}
                onClick={() => {
                  setOperator(op.id);
                  setError("");
                }}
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

          <div className="form-grid mt-125">
            <div className="field full">
              <label htmlFor="amount">Custom amount</label>
              <input
                id="amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={`Amount ${AMOUNT_MIN}–${AMOUNT_MAX}`}
                maxLength={5}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value.replace(/\D/g, "").slice(0, 5));
                  setError("");
                }}
                required
              />
              <p className="recharge-hint">
                Recharge uses this catalog amount. Check the plan and validity
                with {displayOp}, because plans keep changing. Range {AMOUNT_MIN}–
                {AMOUNT_MAX}; pay in Pi at checkout.
              </p>
            </div>
          </div>

          <p className="recharge-warning">
            Once recharge is done, no refund will be given. If wrong number or
            wrong amount is entered by the customer, the responsibility will be
            of the customer.
          </p>

          <label className="recharge-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => {
                setConfirmed(e.target.checked);
                setError("");
              }}
              required
            />
            <span>I have checked the plan and amount</span>
          </label>

          {error && <p className="error-text">{error}</p>}

          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary" disabled={!confirmed}>
              Continue to payment
            </button>
          </div>
        </form>

        <aside className="panel">
          <h2>Summary</h2>
          <div className="summary-row">
            <span>Company</span>
            <span>{displayOp}</span>
          </div>
          <div className="summary-row">
            <span>Number</span>
            <span>{mobile.length === 10 ? mobile : "—"}</span>
          </div>
          <div className="summary-row">
            <span>Amount</span>
            <span>{amount != null ? formatCatalogPi(amount) : "—"}</span>
          </div>
          {amount != null ? (
            <PiGcvPrice inr={amount} className="pi-gcv-price pi-gcv-price--end" />
          ) : null}
          <p className="pay-note mt-085">
            Payment is for the company and amount you enter. Confirm the plan
            with the company before you pay.
          </p>
        </aside>
      </div>
    </div>
  );
}
