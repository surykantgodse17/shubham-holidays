import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { dthOperators, type DthOperatorId } from "../data/mock";
import {
  connectPiForCheckout,
  formatPi,
  formatPiUsdRate,
  initialPiConnectionState,
  inrToPi,
  isPiSandbox,
  friendlyPaymentMessage,
  payWithPi,
  payWithSandboxDemo,
  type PiConnectionState,
} from "../lib/pi";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import { fetchRechargePlans, type Pay2allPlan } from "../lib/rechargePlansApi";
import { addBooking, makeBookingId, updateBooking } from "../lib/storage";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { RechargePlanPicker } from "../components/RechargePlanPicker";

const SUB_RE = /^\d{6,16}$/;
const MOBILE_RE = /^[6-9]\d{9}$/;
const AMOUNT_MIN = 10;
const AMOUNT_MAX = 50000;

type Step = "form" | "PENDING_PI_PAYMENT" | "processing" | "successful" | "failed";

type RechargeOrder = {
  orderNo: number;
  mobile: string;
  subscriberId?: string;
  company: string;
  serviceType?: string;
  customerMobile?: string;
  amountInr: number;
  paymentMethod: string;
  status: string;
  refundPending?: boolean;
  transactionId?: string;
  createdAt?: string;
  completedAt?: string | null;
};

function parseAmount(raw: string) {
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const amount = Number(raw);
  if (!Number.isInteger(amount) || amount < AMOUNT_MIN || amount > AMOUNT_MAX) return null;
  return amount;
}

async function createOrder(body: Record<string, unknown>) {
  await ensureCsrfToken();
  const res = await fetch("/api/recharge-orders", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...browserSessionHeaders(),
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    order?: RechargeOrder;
  };
  if (!res.ok || !data.ok || !data.order) {
    throw new Error(data.error || "Could not create DTH recharge order.");
  }
  return data.order;
}

async function pollOrder(orderNo: number) {
  await ensureCsrfToken();
  const res = await fetch(`/api/recharge-orders?orderNo=${orderNo}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...browserSessionHeaders(),
    },
  });
  const data = (await res.json()) as { ok?: boolean; error?: string; order?: RechargeOrder };
  if (!res.ok || !data.ok || !data.order) {
    throw new Error(data.error || "Could not refresh order.");
  }
  return data.order;
}

export function DthRecharge() {
  const [step, setStep] = useState<Step>("form");
  const [operator, setOperator] = useState<DthOperatorId>("tataplay");
  const [subscriberId, setSubscriberId] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [amountInput, setAmountInput] = useState("350");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [order, setOrder] = useState<RechargeOrder | null>(null);
  const [localBookingId, setLocalBookingId] = useState("");
  const [conn, setConn] = useState<PiConnectionState>(() => initialPiConnectionState());
  const [plans, setPlans] = useState<Pay2allPlan[]>([]);
  const [planCategories, setPlanCategories] = useState<string[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);

  const amount = useMemo(() => parseAmount(amountInput), [amountInput]);
  const opMeta = dthOperators.find((o) => o.id === operator)!;
  const amountPi = amount != null ? inrToPi(amount) : 0;
  const productId = amount != null ? `rc-dth-${operator}-${amount}` : "";

  const canPayWithPi = conn.status === "ready" && conn.hasBridge;
  const canSandboxDemo = conn.status === "sandbox-fallback" || conn.status === "error";
  const isConnecting = conn.status === "connecting";

  useEffect(() => {
    if (!opMeta.providerId) {
      setPlans([]);
      setPlanCategories([]);
      return;
    }
    let cancelled = false;
    setPlansLoading(true);
    (async () => {
      const result = await fetchRechargePlans({ providerId: opMeta.providerId });
      if (cancelled) return;
      setPlansLoading(false);
      if (!result.ok) {
        setPlans([]);
        setPlanCategories([]);
        return;
      }
      setPlans(result.plans);
      setPlanCategories(result.categories);
    })();
    return () => {
      cancelled = true;
    };
  }, [opMeta.providerId]);

  useEffect(() => {
    if (step !== "PENDING_PI_PAYMENT") return;
    let cancelled = false;
    (async () => {
      const next = await connectPiForCheckout((partial) => {
        if (!cancelled) setConn(partial);
      });
      if (!cancelled) setConn(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [step]);

  useEffect(() => {
    if (step !== "processing" || !order?.orderNo) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const next = await pollOrder(order.orderNo);
        if (cancelled) return;
        setOrder(next);
        if (next.status === "SUCCESSFUL") {
          if (localBookingId) {
            updateBooking(localBookingId, {
              status: "confirmed",
              subtitle: `DTH · ${next.company} · VC ${next.mobile} · Order ${next.orderNo} · SUCCESSFUL`,
            });
          }
          setStep("successful");
        } else if (
          next.status === "FAILED" ||
          next.status === "REFUND_PENDING" ||
          next.status === "REFUNDED"
        ) {
          if (localBookingId) {
            updateBooking(localBookingId, {
              status: "failed",
              subtitle: `DTH · ${next.company} · VC ${next.mobile} · Order ${next.orderNo} · ${
                next.refundPending || next.status === "REFUND_PENDING"
                  ? "FAILED — refund pending"
                  : next.status
              }`,
            });
          }
          setStep("failed");
        }
      } catch {
        /* keep waiting */
      }
    };
    tick();
    const id = window.setInterval(tick, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [step, order?.orderNo, localBookingId]);

  function onProceed(e: FormEvent) {
    e.preventDefault();
    const vc = subscriberId.replace(/\D/g, "");
    if (!SUB_RE.test(vc)) {
      setError("Enter a valid subscriber / VC ID (6–16 digits).");
      return;
    }
    if (amount == null) {
      setError(`Enter a recharge amount from ${AMOUNT_MIN} to ${AMOUNT_MAX}.`);
      return;
    }
    const contact = customerMobile.replace(/\D/g, "");
    if (contact && !MOBILE_RE.test(contact)) {
      setError("Customer mobile must be a valid 10-digit Indian number.");
      return;
    }
    if (!confirmed) {
      setError("Tick “I have checked the pack and amount” before recharge.");
      return;
    }
    setError("");
    setStep("PENDING_PI_PAYMENT");
  }

  function rememberLocalBooking(created: RechargeOrder, bookingId: string, amountInr: number) {
    addBooking({
      kind: "recharge",
      id: productId || `rc-dth-${created.orderNo}`,
      title: `${created.company} DTH recharge`,
      subtitle: `DTH · ${created.company} · VC ${created.mobile} · Order ${created.orderNo} · PENDING`,
      amount: amountInr,
      bookingId,
      createdAt: new Date().toISOString(),
      guestName: created.mobile,
      email: confirmEmail.trim(),
      paymentMethod: "Pi",
      status: "pending",
      meta: {
        orderNo: String(created.orderNo),
        serviceType: "dth",
        subscriberId: created.mobile,
        company: created.company,
      },
    });
    setLocalBookingId(bookingId);
  }

  async function onIHavePaid(e: FormEvent) {
    e.preventDefault();
    if (amount == null || !productId) return;
    setError("");
    if (!canPayWithPi) {
      setError("Pi is not ready yet. Wait for Ready, or open this app in Pi Browser.");
      return;
    }
    setProcessing(true);
    const bookingId = makeBookingId();
    const vc = subscriberId.replace(/\D/g, "");
    try {
      let paymentId = "";
      let txid = "";
      try {
        const result = await payWithPi({
          kind: "recharge",
          productId,
          guests: 1,
          nights: 1,
          memo: `Shubham Holidays · ${opMeta.name} DTH`.slice(0, 120),
          bookingId,
          guestName: vc,
          email: confirmEmail.trim() || "dth@shubhamholidays.local",
          title: `${opMeta.name} DTH`,
          subtitle: `VC ${vc}`,
          amountInr: amount,
        });
        paymentId = result.paymentId || "";
        txid = result.txid || "";
      } catch {
        /* Pi did not finish. The attempt still needs an admin order. */
      }
      const created = await createOrder({
        serviceType: "dth",
        subscriberId: vc,
        company: opMeta.name,
        amountInr: amount,
        paymentMethod: "Pi",
        piPaymentId: paymentId,
        piTxid: txid,
        customerEmail: confirmEmail.trim(),
        customerMobile: customerMobile.replace(/\D/g, ""),
      });
      rememberLocalBooking(created, bookingId, amount);
      setOrder(created);
      setStep("processing");
    } catch (err) {
      setError(friendlyPaymentMessage(err));
    } finally {
      setProcessing(false);
    }
  }

  async function onSandboxDemo() {
    if (amount == null) return;
    setError("");
    setProcessing(true);
    const bookingId = makeBookingId();
    const vc = subscriberId.replace(/\D/g, "");
    try {
      const result = await payWithSandboxDemo({ amountInr: amount, bookingId });
      const created = await createOrder({
        serviceType: "dth",
        subscriberId: vc,
        company: opMeta.name,
        amountInr: amount,
        paymentMethod: "Pi",
        piPaymentId: result.paymentId || "",
        piTxid: "",
        customerEmail: confirmEmail.trim(),
        customerMobile: customerMobile.replace(/\D/g, ""),
      });
      rememberLocalBooking(created, bookingId, amount);
      setOrder(created);
      setStep("processing");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Local demo failed.");
    } finally {
      setProcessing(false);
    }
  }

  const policyBlock = (
    <>
      <p className="recharge-warning">Once a recharge is successful, no refund will be provided.</p>
      <p className="recharge-hint">If a recharge fails, a refund will be issued.</p>
    </>
  );

  if (step === "processing" && order) {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">DTH Recharge</span>
          <h1>Payment verification</h1>
          <p>Your payment is being verified. DTH recharge usually completes in 2–5 minutes after admin approval.</p>
          <Steps
            items={[
              { label: "Operator", state: "done" },
              { label: "Amount", state: "done" },
              { label: "Pay", state: "done" },
              { label: "Process", state: "active" },
            ]}
          />
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <div className="summary-row">
              <span>Order No.</span>
              <span>{order.orderNo}</span>
            </div>
            <div className="summary-row">
              <span>Type</span>
              <span>DTH</span>
            </div>
            <div className="summary-row">
              <span>VC / Subscriber</span>
              <span>{order.mobile}</span>
            </div>
            <div className="summary-row">
              <span>Operator</span>
              <span>{order.company}</span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={order.amountInr} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Status</span>
              <span>PENDING</span>
            </div>
            {policyBlock}
          </div>
        </div>
      </div>
    );
  }

  if (step === "successful" && order) {
    const when = order.completedAt || order.createdAt || new Date().toISOString();
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">DTH Recharge</span>
          <h1>Recharge Successful</h1>
          <p>Order No. {order.orderNo}</p>
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <h2>Receipt</h2>
            <div className="summary-row">
              <span>VC / Subscriber</span>
              <span>{order.mobile}</span>
            </div>
            <div className="summary-row">
              <span>Operator</span>
              <span>{order.company}</span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={order.amountInr} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Transaction ID</span>
              <span>{order.transactionId || "—"}</span>
            </div>
            <div className="summary-row">
              <span>Date</span>
              <span>{new Date(when).toLocaleString()}</span>
            </div>
            {policyBlock}
            <button type="button" className="btn btn-sea mt-115" onClick={() => window.location.reload()}>
              New DTH recharge
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "failed" && order) {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">DTH Recharge</span>
          <h1>
            {order.refundPending || order.status === "REFUND_PENDING"
              ? "Recharge failed - refund process initiated."
              : "Recharge failed"}
          </h1>
          <p>Order No. {order.orderNo}</p>
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <div className="summary-row">
              <span>Status</span>
              <span>{order.status}</span>
            </div>
            {policyBlock}
            <button type="button" className="btn btn-sea mt-115" onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "PENDING_PI_PAYMENT" && amount != null) {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">DTH रिचार्ज</span>
          <h1>
            Pay {formatPi(amountPi)} for Rs. {amount} DTH Recharge
          </h1>
          <p>
            {opMeta.name} · VC {subscriberId} · Pay with {isPiSandbox() ? "Test Pi" : "Pi"} at GCV{" "}
            {formatPiUsdRate()}. Status: PENDING_PI_PAYMENT.
          </p>
          <Steps
            items={[
              { label: "Operator", state: "done" },
              { label: "Amount", state: "done" },
              { label: "Pay", state: "active" },
            ]}
          />
        </div>

        <div className="shell checkout-order-top">
          <div className="panel checkout-order-panel">
            <h2>Summary</h2>
            <div className="summary-row">
              <span>Type</span>
              <span>DTH</span>
            </div>
            <div className="summary-row">
              <span>Operator</span>
              <span>{opMeta.name}</span>
            </div>
            <div className="summary-row">
              <span>VC / Subscriber</span>
              <span>{subscriberId}</span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={amount} className="triple-price triple-price--end" />
            </div>
            {policyBlock}
            <button type="button" className="btn btn-text mt-085" onClick={() => setStep("form")}>
              ← Edit details
            </button>
          </div>
        </div>

        <div className="shell checkout-pay-grid">
          <form className="panel checkout-pay-panel" onSubmit={onIHavePaid}>
            <h2>Pay by Pi</h2>
            <p className="pay-note">
              Pay <strong>{formatPi(amountPi)}</strong> for Rs. {amount} DTH · {formatPiUsdRate()}.
            </p>
            <p className="pay-note mt-055">
              Approve the Pi payment, then tap I Have Paid. Your order stays pending until payment is
              verified — no auto completion before approval.
            </p>
            {error ? <p className="error-text">{error}</p> : null}
            <button
              type="submit"
              className="btn btn-primary btn-pi btn-block mt-115"
              disabled={processing || isConnecting || !canPayWithPi}
            >
              {processing && canPayWithPi
                ? "Waiting for Pi…"
                : isConnecting
                  ? "Checking Pi Browser…"
                  : canPayWithPi
                    ? "I Have Paid"
                    : "I Have Paid (open in Pi Browser)"}
            </button>
            {canSandboxDemo ? (
              <div className="demo-pay-block">
                <p className="demo-pay-warning">
                  Local demo only — creates a PENDING DTH order. Not a real Pi payment.
                </p>
                <button
                  type="button"
                  className="btn btn-ghost btn-block"
                  disabled={processing}
                  onClick={() => void onSandboxDemo()}
                >
                  {processing ? "Saving…" : `Try local demo (${formatPi(amountPi)})`}
                </button>
              </div>
            ) : null}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">DTH रिचार्ज</span>
        <h1>DTH Recharge</h1>
        <p>
          Tata Play, Airtel Digital, Dish TV, d2h, Sun Direct. Pick a live pack or enter a custom
          amount. Pay with {isPiSandbox() ? "Test Pi" : "Pi"} at GCV {formatPiUsdRate()}.{" "}
          <Link to="/recharge">Mobile Recharge</Link>
        </p>
        <Steps
          items={[
            { label: "Operator", state: "active" },
            { label: "Amount", state: "todo" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell book-layout">
        <form className="panel" onSubmit={onProceed}>
          <h2>Operator</h2>
          <div className="search-tabs recharge-ops" role="tablist" aria-label="DTH operator">
            {dthOperators.map((op) => (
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
              <label htmlFor="dth-vc">Subscriber / VC ID</label>
              <input
                id="dth-vc"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="6–16 digit subscriber / VC number"
                maxLength={16}
                value={subscriberId}
                onChange={(e) => {
                  setSubscriberId(e.target.value.replace(/\D/g, "").slice(0, 16));
                  setError("");
                }}
                required
              />
            </div>
          </div>

          <RechargePlanPicker
            plans={plans.filter((p) => Math.ceil(p.amount) >= AMOUNT_MIN)}
            categories={planCategories}
            selectedAmount={amount}
            loading={plansLoading}
            onSelect={(plan) => {
              // Orders store whole rupees (integer amount_inr) — ceil pack price.
              const whole = Math.max(AMOUNT_MIN, Math.ceil(Number(plan.amount) || 0));
              setAmountInput(String(whole));
              setError("");
            }}
          />

          <div className="form-grid mt-125">
            <div className="field full">
              <label htmlFor="dth-amount">Amount (₹)</label>
              <input
                id="dth-amount"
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
                {plans.length
                  ? "Selected from a pack or typed manually (whole rupees). Confirm pack details with the operator."
                  : "Enter a custom amount if packs are unavailable."}{" "}
                Range ₹{AMOUNT_MIN}–{AMOUNT_MAX}.
              </p>
            </div>
            <div className="field full">
              <label htmlFor="dth-contact">Customer mobile (optional)</label>
              <input
                id="dth-contact"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit contact for receipt"
                maxLength={10}
                value={customerMobile}
                onChange={(e) => {
                  setCustomerMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setError("");
                }}
              />
            </div>
            <div className="field full">
              <label htmlFor="dth-email">Email (for confirmation)</label>
              <input
                id="dth-email"
                type="email"
                autoComplete="email"
                placeholder="Optional"
                value={confirmEmail}
                onChange={(e) => {
                  setConfirmEmail(e.target.value);
                  setError("");
                }}
              />
            </div>
          </div>

          {policyBlock}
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
            <span>I have checked the pack and amount</span>
          </label>

          {error ? <p className="error-text">{error}</p> : null}

          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary" disabled={!confirmed}>
              Proceed
            </button>
          </div>
        </form>

        <aside className="panel">
          <h2>Summary</h2>
          <div className="summary-row">
            <span>Type</span>
            <span>DTH</span>
          </div>
          <div className="summary-row">
            <span>Operator</span>
            <span>{opMeta.name}</span>
          </div>
          <div className="summary-row">
            <span>VC / Subscriber</span>
            <span>{subscriberId.length >= 6 ? subscriberId : "—"}</span>
          </div>
          <div className="summary-row summary-row-stack">
            <span>Amount</span>
            {amount != null ? (
              <TriplePrice inr={amount} className="triple-price triple-price--end" />
            ) : (
              <span>—</span>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
