import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  rechargeCircles,
  rechargeOperators,
  type RechargeOperatorId,
} from "../data/mock";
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
import {
  fetchRechargeCircles,
  fetchRechargePlans,
  type Pay2allCircle,
  type Pay2allPlan,
} from "../lib/rechargePlansApi";
import { addBooking, makeBookingId, updateBooking } from "../lib/storage";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { RechargePlanPicker } from "../components/RechargePlanPicker";

const MOBILE_RE = /^[6-9]\d{9}$/;
const AMOUNT_MIN = 10;
const AMOUNT_MAX = 10000;

const OPERATOR_SLUG: Record<RechargeOperatorId, string> = {
  airtel: "airtel",
  vodafone: "vi",
  jio: "jio",
  bsnl: "bsnl",
};

/** Client-only until order is created after "I Have Paid". */
type Step = "form" | "PENDING_PI_PAYMENT" | "processing" | "successful" | "failed";

type RechargeOrder = {
  orderNo: number;
  mobile: string;
  company: string;
  circle?: string;
  amountInr: number;
  paymentMethod: string;
  status: string;
  refundPending?: boolean;
  transactionId?: string;
  createdAt?: string;
  completedAt?: string | null;
};

function companyName(id: RechargeOperatorId, name: string) {
  if (id === "vodafone") return "Vi (Vodafone)";
  return name;
}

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
    throw new Error(data.error || "Could not create recharge order.");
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

export function MobileRecharge() {
  const [step, setStep] = useState<Step>("form");
  const [operator, setOperator] = useState<RechargeOperatorId>("jio");
  const [mobile, setMobile] = useState("");
  const [apiCircles, setApiCircles] = useState<Pay2allCircle[]>([]);
  const [circleId, setCircleId] = useState<number | null>(null);
  const [circle, setCircle] = useState<string>(rechargeCircles[0]);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [amountInput, setAmountInput] = useState("200");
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
  const opMeta = rechargeOperators.find((o) => o.id === operator)!;
  const displayOp = companyName(opMeta.id, opMeta.name);
  const amountPi = amount != null ? inrToPi(amount) : 0;
  const productId =
    amount != null ? `rc-${OPERATOR_SLUG[operator]}-${amount}` : "";

  const canPayWithPi = conn.status === "ready" && conn.hasBridge;
  const canSandboxDemo = conn.status === "sandbox-fallback" || conn.status === "error";
  const isConnecting = conn.status === "connecting";
  const useApiCircles = apiCircles.length > 0;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await fetchRechargeCircles();
      if (cancelled || !result.ok) return;
      setApiCircles(result.circles);
      const preferred =
        result.circles.find((c) => /maharashtra/i.test(c.name)) || result.circles[0];
      if (preferred) {
        setCircleId(preferred.circleId);
        setCircle(preferred.name);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!opMeta.providerId || circleId == null) {
      setPlans([]);
      setPlanCategories([]);
      return;
    }
    let cancelled = false;
    setPlansLoading(true);
    (async () => {
      const result = await fetchRechargePlans({
        providerId: opMeta.providerId,
        circleId,
      });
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
  }, [opMeta.providerId, circleId]);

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
              subtitle: `${next.company} · ${next.mobile} · Order ${next.orderNo} · SUCCESSFUL`,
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
              subtitle: `${next.company} · ${next.mobile} · Order ${next.orderNo} · ${
                next.refundPending || next.status === "REFUND_PENDING"
                  ? "FAILED — refund pending"
                  : next.status
              }`,
            });
          }
          setStep("failed");
        }
        // PROVIDER_PENDING / PENDING — keep polling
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
    const digits = mobile.replace(/\D/g, "");
    if (!MOBILE_RE.test(digits)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (amount == null) {
      setError(`Enter a recharge amount from ${AMOUNT_MIN} to ${AMOUNT_MAX}.`);
      return;
    }
    if (!circle.trim()) {
      setError("Select your circle.");
      return;
    }
    if (!confirmed) {
      setError("Tick “I have checked the plan and amount” before recharge.");
      return;
    }
    setError("");
    setStep("PENDING_PI_PAYMENT");
  }

  function rememberLocalBooking(created: RechargeOrder, bookingId: string, amountInr: number) {
    addBooking({
      kind: "recharge",
      id: productId || `rc-${created.orderNo}`,
      title: `${created.company} recharge`,
      subtitle: `${created.company} · ${created.mobile} · Order ${created.orderNo} · PENDING`,
      amount: amountInr,
      bookingId,
      createdAt: new Date().toISOString(),
      guestName: created.mobile,
      email: confirmEmail.trim(),
      paymentMethod: "Pi",
      status: "pending",
      meta: {
        orderNo: String(created.orderNo),
        circle: created.circle || circle,
        mobile: created.mobile,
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
    try {
      // Record PENDING for admin even when the Pi screen errors. Do not call the recharge provider.
      let paymentId = "";
      let txid = "";
      try {
        const result = await payWithPi({
          kind: "recharge",
          productId,
          guests: 1,
          nights: 1,
          memo: `Shubham Holidays · ${displayOp} recharge`.slice(0, 120),
          bookingId,
          guestName: mobile.replace(/\D/g, ""),
          email: confirmEmail.trim() || "recharge@shubhamholidays.local",
          title: `${displayOp} prepaid`,
          subtitle: `${mobile} · ${circle}`,
          amountInr: amount,
        });
        paymentId = result.paymentId || "";
        txid = result.txid || "";
      } catch {
        /* Pi did not finish. The attempt still needs an admin order. */
      }
      const created = await createOrder({
        mobile: mobile.replace(/\D/g, ""),
        company: displayOp,
        circle,
        amountInr: amount,
        paymentMethod: "Pi",
        piPaymentId: paymentId,
        piTxid: txid,
        customerEmail: confirmEmail.trim(),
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
    try {
      const result = await payWithSandboxDemo({ amountInr: amount, bookingId });
      const created = await createOrder({
        mobile: mobile.replace(/\D/g, ""),
        company: displayOp,
        circle,
        amountInr: amount,
        paymentMethod: "Pi",
        piPaymentId: result.paymentId || "",
        piTxid: "",
        customerEmail: confirmEmail.trim(),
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
      <p className="recharge-warning">
        Once a recharge is successful, no refund will be provided.
      </p>
      <p className="recharge-hint">If a recharge fails, a refund will be issued.</p>
    </>
  );

  if (step === "processing" && order) {
    return (
      <div className="page">
        <div className="shell page-hero">
          <span className="eyebrow">Mobile Recharge</span>
          <h1>Payment verification</h1>
          <p>Your payment is being verified. You will get recharge in 2-5 minutes.</p>
          <Steps
            items={[
              { label: "Company", state: "done" },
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
              <span>Number</span>
              <span>{order.mobile}</span>
            </div>
            <div className="summary-row">
              <span>Company</span>
              <span>{order.company}</span>
            </div>
            {(order.circle || circle) && (
              <div className="summary-row">
                <span>Circle</span>
                <span>{order.circle || circle}</span>
              </div>
            )}
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={order.amountInr} className="triple-price triple-price--end" />
            </div>
            <div className="summary-row">
              <span>Payment</span>
              <span>{order.paymentMethod}</span>
            </div>
            <div className="summary-row">
              <span>Status</span>
              <span>PENDING</span>
            </div>
            <p className="pay-note mt-085">
              Your payment is being verified. You will get recharge in 2-5 minutes. This page updates
              when the recharge finishes.
            </p>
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
          <span className="eyebrow">Mobile Recharge</span>
          <h1>Recharge Successful</h1>
          <p>Order No. {order.orderNo}</p>
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <h2>Receipt</h2>
            <div className="summary-row">
              <span>Number</span>
              <span>{order.mobile}</span>
            </div>
            <div className="summary-row">
              <span>Company</span>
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
              New recharge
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
          <span className="eyebrow">Mobile Recharge</span>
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
          <span className="eyebrow">मोबाइल रिचार्ज · Prepaid</span>
          <h1>
            Pay {formatPi(amountPi)} for Rs. {amount} Recharge
          </h1>
          <p>
            {displayOp} · {mobile} · {circle}. Pay with {isPiSandbox() ? "Test Pi" : "Pi"} at GCV{" "}
            {formatPiUsdRate()}. Status: PENDING_PI_PAYMENT.
          </p>
          <Steps
            items={[
              { label: "Company", state: "done" },
              { label: "Amount", state: "done" },
              { label: "Pay", state: "active" },
            ]}
          />
        </div>

        <div className="shell checkout-order-top">
          <div className="panel checkout-order-panel">
            <h2>Summary</h2>
            <div className="summary-row">
              <span>Company</span>
              <span>{displayOp}</span>
            </div>
            <div className="summary-row">
              <span>Number</span>
              <span>{mobile}</span>
            </div>
            <div className="summary-row">
              <span>Circle</span>
              <span>{circle}</span>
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
              Pay <strong>{formatPi(amountPi)}</strong> for Rs. {amount} Recharge · {formatPiUsdRate()}.
            </p>
            <p className="pay-note mt-055">
              Pi payment goes to Shubham Holidays via the Pi Network payment screen (same setup used
              for other bookings). Approve the Pi payment, then tap I Have Paid.
            </p>
            {error && <p className="error-text">{error}</p>}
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
            {canSandboxDemo && (
              <div className="demo-pay-block">
                <p className="demo-pay-warning">
                  Local demo only — creates a PENDING recharge order in this environment. Not a real Pi
                  payment.
                </p>
                <button
                  type="button"
                  className="btn btn-ghost btn-block"
                  disabled={processing}
                  onClick={onSandboxDemo}
                >
                  {processing ? "Saving…" : `Try local demo (${formatPi(amountPi)})`}
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">मोबाइल रिचार्ज · Prepaid</span>
        <h1>Mobile Recharge</h1>
        <p>
          Enter mobile number, operator, and circle — pick a live plan or enter a custom amount.
          Plans keep changing; confirm with the operator before you pay. Pay with{" "}
          {isPiSandbox() ? "Test Pi" : "Pi"} at GCV {formatPiUsdRate()}. Looking for TV?{" "}
          <a href="#/recharge/dth">DTH Recharge</a>.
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
        <form className="panel" onSubmit={onProceed}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="mobile">Mobile Number</label>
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

          <h2 className="mt-125">Operator</h2>
          <div className="search-tabs recharge-ops" role="tablist" aria-label="Operator">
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
              <label htmlFor="circle">Circle</label>
              {useApiCircles ? (
                <select
                  id="circle"
                  value={circleId ?? ""}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    const match = apiCircles.find((c) => c.circleId === id);
                    setCircleId(Number.isFinite(id) ? id : null);
                    setCircle(match?.name || "");
                    setError("");
                  }}
                  required
                >
                  {apiCircles.map((c) => (
                    <option key={c.circleId} value={c.circleId}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="circle"
                  value={circle}
                  onChange={(e) => {
                    setCircle(e.target.value);
                    setCircleId(null);
                    setError("");
                  }}
                  required
                >
                  {rechargeCircles.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <RechargePlanPicker
            plans={plans}
            categories={planCategories}
            selectedAmount={amount}
            loading={plansLoading}
            onSelect={(plan) => {
              setAmountInput(String(plan.amount));
              setError("");
            }}
          />

          <div className="form-grid mt-125">
            <div className="field full">
              <label htmlFor="amount">Amount (₹)</label>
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
                {plans.length
                  ? `Selected from a plan or typed manually. Check plan/validity with ${displayOp}. Range ${AMOUNT_MIN}–${AMOUNT_MAX}.`
                  : `Enter a custom amount if plans are unavailable. Check plan/validity with ${displayOp}. Range ${AMOUNT_MIN}–${AMOUNT_MAX}.`}
              </p>
            </div>
            <div className="field full">
              <label htmlFor="confirmEmail">Email (for confirmation)</label>
              <input
                id="confirmEmail"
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
          <p className="recharge-warning">
            Once recharge is done, no refund will be given. If wrong number or wrong amount is
            entered by the customer, the responsibility will be of the customer.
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
              Proceed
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
            <span>Circle</span>
            <span>{circle || "—"}</span>
          </div>
          <div className="summary-row summary-row-stack">
            <span>Amount</span>
            {amount != null ? (
              <TriplePrice inr={amount} className="triple-price triple-price--end" />
            ) : (
              <span>—</span>
            )}
          </div>
          <p className="pay-note mt-085">
            Payment is for the company and amount you enter. Confirm the plan with the company
            before you pay.
          </p>
        </aside>
      </div>
    </div>
  );
}
