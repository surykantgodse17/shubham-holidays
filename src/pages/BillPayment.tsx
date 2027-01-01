import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { billCategoryBySlug, FASTAG_SLUG } from "../data/billCategories";
import {
  connectPiForCheckout,
  formatPi,
  formatPiUsdRate,
  initialPiConnectionState,
  inrToPi,
  isPiSandbox,
  inPiBrowser,
  payWithPi,
  payWithSandboxDemo,
  type PiConnectionState,
} from "../lib/pi";
import { browserSessionHeaders, ensureCsrfToken, postBrowserJson } from "../lib/csrf";
import { PaymentProcessingNote } from "../components/PaymentProcessingNote";
import {
  fetchBbpsBillerDetails,
  fetchBbpsBillers,
  fetchBbpsBill,
  type BbpsBiller,
  type BbpsBillerDetails,
  type BbpsFetchResult,
  type BbpsParam,
} from "../lib/bbpsApi";
import { addBooking, makeBookingId, updateBooking } from "../lib/storage";
import { isBillPaymentTestMode } from "../lib/billPaymentTestMode";
import { EducationFeesBillerPicker } from "../components/EducationFeesBillerPicker";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { hideProviderBrand } from "../lib/hideProviderBrand";

const MOBILE_RE = /^[6-9]\d{9}$/;
const AMOUNT_MIN = 1;
const AMOUNT_MAX = 100000;

type Step = "form" | "PENDING_PI_PAYMENT" | "processing" | "successful" | "failed";

type RechargeOrder = {
  orderNo: number;
  mobile: string;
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
  bbpsCategory?: string;
  bbpsBillNumber?: string;
  bbpsCustomerName?: string;
};

type Props = {
  /** When set, locks category (e.g. FASTag under Recharge). */
  fixedCategory?: string;
  serviceType?: "bill" | "fastag";
  eyebrow?: string;
  title?: string;
};

async function createOrder(body: Record<string, unknown>) {
  const { ok, data } = await postBrowserJson("/api/recharge-orders", body);
  const order = data.order as RechargeOrder | undefined;
  if (!ok || data.ok === false || !order) {
    throw new Error("Could not save this payment yet.");
  }
  return order;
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

function validateParam(param: BbpsParam, value: string) {
  const v = value;
  if (!param.optional && !v.trim()) return `${param.paramName} is required.`;
  if (!v.trim()) return "";
  const min = Number(param.minLength);
  const max = Number(param.maxLength);
  if (Number.isFinite(min) && min > 0 && v.length < min) {
    return `${param.paramName} must be at least ${min} characters.`;
  }
  if (Number.isFinite(max) && max > 0 && v.length > max) {
    return `${param.paramName} must be at most ${max} characters.`;
  }
  if (param.dataType?.toUpperCase() === "NUMERIC" && !/^\d+$/.test(v)) {
    return `${param.paramName} must be numeric.`;
  }
  return "";
}

export function BillPayment({
  fixedCategory,
  serviceType: serviceTypeProp,
  eyebrow,
  title,
}: Props) {
  const { categorySlug: routeSlug } = useParams();
  const categorySlug = String(fixedCategory || routeSlug || "")
    .trim()
    .toLowerCase();
  const isFastag = categorySlug === FASTAG_SLUG || serviceTypeProp === "fastag";
  const serviceType: "bill" | "fastag" = isFastag ? "fastag" : "bill";
  const categoryMeta = isFastag
    ? { slug: FASTAG_SLUG, label: "FASTag", short: "FASTag" }
    : billCategoryBySlug(categorySlug);

  const pageEyebrow = eyebrow || (isFastag ? "Recharge" : "Bill Payment");
  const pageTitle = title || categoryMeta?.label || "Bill Payment";
  const billTestMode = isBillPaymentTestMode();

  const [step, setStep] = useState<Step>("form");
  const [billers, setBillers] = useState<BbpsBiller[]>([]);
  const [billersLoading, setBillersLoading] = useState(false);
  const [billersError, setBillersError] = useState("");
  const [billerId, setBillerId] = useState("");
  const [details, setDetails] = useState<BbpsBillerDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [customerMobile, setCustomerMobile] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [fetched, setFetched] = useState<BbpsFetchResult | null>(null);
  const [typedAmount, setTypedAmount] = useState("");
  const [typedName, setTypedName] = useState("");
  const [fetching, setFetching] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [payNotice, setPayNotice] = useState(false);
  const [order, setOrder] = useState<RechargeOrder | null>(null);
  const [localBookingId, setLocalBookingId] = useState("");
  const [conn, setConn] = useState<PiConnectionState>(() => initialPiConnectionState());

  const typedAmountInr = (() => {
    const n = Number(typedAmount);
    if (!Number.isInteger(n) || n < AMOUNT_MIN || n > AMOUNT_MAX) return null;
    return n;
  })();
  const amountInr = billTestMode ? typedAmountInr : (fetched?.amountInr ?? null);
  const typedCustomerName = typedName.trim();
  const billCustomerName = billTestMode ? typedCustomerName : fetched?.customerName || "";
  const amountPi = amountInr != null ? inrToPi(amountInr) : 0;
  const productId =
    amountInr != null ? `bp-${serviceType}-${categorySlug}-${amountInr}` : "";

  const canSandboxDemo = conn.status === "sandbox-fallback" || conn.status === "error";

  const selectedBiller = useMemo(
    () => billers.find((b) => b.billerId === billerId) || null,
    [billers, billerId],
  );

  useEffect(() => {
    if (!categorySlug || (!isFastag && !billCategoryBySlug(categorySlug))) return;
    let cancelled = false;
    setBillersLoading(true);
    setBillersError("");
    setBillerId("");
    setDetails(null);
    setFetched(null);
    setTypedAmount("");
    setTypedName("");
    (async () => {
      const result = await fetchBbpsBillers(categorySlug);
      if (cancelled) return;
      setBillersLoading(false);
      if (!result.ok) {
        setBillers([]);
        setBillersError(
          result.error ||
            (result.blocked
              ? "Service temporarily unavailable, please try again."
              : "Could not load billers."),
        );
        return;
      }
      setBillers(result.billers);
    })();
    return () => {
      cancelled = true;
    };
    // Only re-fetch when the category slug changes (not on every render).
  }, [categorySlug, isFastag]);

  useEffect(() => {
    if (!billerId) {
      setDetails(null);
      setParamValues({});
      setFetched(null);
      return;
    }
    if (categorySlug === "education-fees") {
      setDetails(null);
      setDetailsLoading(false);
      setParamValues({});
      setFetched(null);
      setTypedAmount("");
      setTypedName("");
      return;
    }
    let cancelled = false;
    setDetailsLoading(true);
    setFetched(null);
    setTypedAmount("");
    setTypedName("");
    (async () => {
      const result = await fetchBbpsBillerDetails(billerId, categorySlug);
      if (cancelled) return;
      setDetailsLoading(false);
      setDetails(result);
      const next: Record<string, string> = {};
      for (const p of result.params || []) next[p.paramName] = "";
      setParamValues(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [billerId, categorySlug]);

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
              subtitle: `${pageTitle} · ${next.company} · Order ${next.orderNo} · SUCCESSFUL`,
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
              subtitle: `${pageTitle} · ${next.company} · Order ${next.orderNo} · ${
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
  }, [step, order?.orderNo, localBookingId, pageTitle]);

  if (!categoryMeta && !isFastag) {
    return (
      <div className="page page-support-clear-mobile">
        <div className="shell page-hero">
          <span className="eyebrow">Bill Payment</span>
          <h1>Category not found</h1>
          <p>
            <Link to="/bills">Back to Bill Payment</Link>
          </p>
        </div>
      </div>
    );
  }

  async function onFetchBill(e: FormEvent) {
    e.preventDefault();
    setError("");
    setFetched(null);
    setTypedAmount("");
    setTypedName("");
    if (!billerId || !details?.ok) {
      setError("Select a biller first.");
      return;
    }
    for (const p of details.params) {
      const msg = validateParam(p, paramValues[p.paramName] || "");
      if (msg) {
        setError(msg);
        return;
      }
    }
    const mobile = customerMobile.replace(/\D/g, "");
    if (!MOBILE_RE.test(mobile)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setFetching(true);
    try {
      const result = await fetchBbpsBill({
        billerId,
        params: paramValues,
        mobileNumber: mobile,
        serviceType,
        category: categorySlug,
      });
      if (billTestMode) {
        if (!result.ok || !result.referenceId) {
          setError(result.error || "Could not fetch this bill.");
          return;
        }
        setFetched({
          ...result,
          customerName: "",
          dueDate: "-",
          amount: null,
          amountInr: null,
        });
        setConfirmed(false);
        return;
      }
      if (!result.ok || !result.referenceId || result.amountInr == null) {
        setError(result.error || "Could not fetch this bill.");
        return;
      }
      if (result.amountInr < AMOUNT_MIN || result.amountInr > AMOUNT_MAX) {
        setError(`Fetched amount ₹${result.amountInr} is outside the allowed range.`);
        return;
      }
      setFetched(result);
      setConfirmed(false);
    } finally {
      setFetching(false);
    }
  }

  function onProceed(e: FormEvent) {
    e.preventDefault();
    if (!fetched?.ok) {
      setError("Fetch the bill before paying.");
      return;
    }
    if (billTestMode && typedCustomerName.length < 2) {
      setError("Enter the customer name.");
      return;
    }
    if (amountInr == null) {
      setError(
        billTestMode
          ? `Enter an amount from ₹${AMOUNT_MIN} to ₹${AMOUNT_MAX}.`
          : "Fetch the bill before paying.",
      );
      return;
    }
    if (!confirmed) {
      setError("Tick the confirmation before paying.");
      return;
    }
    if (details && !details.walletAllowed) {
      setError(
        "This biller is not available for bill pay right now. Please choose another biller.",
      );
      return;
    }
    setError("");
    setStep("PENDING_PI_PAYMENT");
  }

  function rememberLocalBooking(created: RechargeOrder, bookingId: string, amount: number) {
    addBooking({
      kind: "recharge",
      id: productId || `bp-${created.orderNo}`,
      title: `${created.company} ${isFastag ? "FASTag" : "bill"}`,
      subtitle: `${pageTitle} · ${created.company} · Order ${created.orderNo} · PENDING`,
      amount,
      bookingId,
      createdAt: new Date().toISOString(),
      guestName: created.bbpsCustomerName || created.mobile,
      email: confirmEmail.trim(),
      paymentMethod: "Pi",
      status: "pending",
      meta: {
        orderNo: String(created.orderNo),
        serviceType,
        category: categorySlug,
        company: created.company,
      },
    });
    setLocalBookingId(bookingId);
  }

  async function submitAfterPi(piPaymentId: string, piTxid: string) {
    if (!fetched || amountInr == null || !selectedBiller) {
      throw new Error("Missing bill details.");
    }
    const bookingId = makeBookingId();
    const created = await createOrder({
      serviceType,
      company: selectedBiller.billerName,
      billerName: selectedBiller.billerName,
      amountInr,
      paymentMethod: "Pi",
      piPaymentId,
      piTxid,
      customerEmail: confirmEmail.trim(),
      customerMobile: customerMobile.replace(/\D/g, ""),
      bbpsCategory: categorySlug,
      bbpsBillerId: billerId,
      bbpsReferenceId: fetched.referenceId,
      bbpsParams: paramValues,
      bbpsFetchAmount: String(billTestMode ? amountInr : (fetched.amount ?? amountInr)),
      bbpsCustomerName: billTestMode ? typedCustomerName : fetched.customerName,
      bbpsBillNumber: fetched.billNumber,
      bbpsDueDate: billTestMode ? "-" : fetched.dueDate,
      bbpsPaymentBy: details?.paymentBy || "wallet",
    });
    rememberLocalBooking(created, bookingId, amountInr);
    setOrder(created);
    setStep("processing");
  }

  async function onIHavePaid(e: FormEvent) {
    e.preventDefault();
    if (amountInr == null || !productId) return;
    setError("");
    setPayNotice(true);
    setProcessing(true);
    try {
      // Insert PENDING before Pi so an unfinished payment is already on the admin list.
      // submitAfterPi only inserts — it does not call the recharge provider.
      await submitAfterPi("", "");
    } catch {
      /* Keep the processing line. Do not show a raw or Pi-start error. */
    }
    const bookingId = makeBookingId();
    void payWithPi({
      kind: "recharge",
      productId,
      guests: 1,
      nights: 1,
      memo: `Shubham Holidays · ${pageTitle}`.slice(0, 120),
      bookingId,
      guestName: billCustomerName || customerMobile,
      email: confirmEmail.trim() || "bill@shubhamholidays.local",
      title: pageTitle,
      subtitle: selectedBiller?.billerName || categorySlug,
      amountInr,
    }).catch(() => {
      /* Row is already PENDING. Keep the raw HTTP error off this screen. */
    });
    setProcessing(false);
  }

  async function onSandboxDemo() {
    if (amountInr == null) return;
    setError("");
    setProcessing(true);
    try {
      const bookingId = makeBookingId();
      const result = await payWithSandboxDemo({ amountInr, bookingId });
      await submitAfterPi(result.paymentId || "", "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Local demo failed.");
    } finally {
      setProcessing(false);
    }
  }

  const policyBlock = (
    <>
      <p className="recharge-warning">
        Once a {isFastag ? "FASTag recharge" : "bill payment"} is successful, no refund will be
        provided.
      </p>
      <p className="recharge-hint">If payment fails at the provider, a refund will be issued.</p>
    </>
  );

  if (step === "processing" && order) {
    return (
      <div className="page page-support-clear-mobile">
        <div className="shell page-hero">
          <span className="eyebrow">{pageEyebrow}</span>
          <h1>Payment verification</h1>
          <PaymentProcessingNote />
          <p>
            Your Pi payment is being verified. {pageTitle} usually completes in a few minutes after
            admin approval.
          </p>
          <Steps
            items={[
              { label: "Biller", state: "done" },
              { label: "Bill", state: "done" },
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
              <span>{isFastag ? "FASTag" : "Bill"}</span>
            </div>
            <div className="summary-row">
              <span>Biller</span>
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
    return (
      <div className="page page-support-clear-mobile">
        <div className="shell page-hero">
          <span className="eyebrow">{pageEyebrow}</span>
          <h1>{isFastag ? "FASTag Successful" : "Bill Paid"}</h1>
          <p>Order No. {order.orderNo}</p>
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <h2>Receipt</h2>
            <div className="summary-row">
              <span>Biller</span>
              <span>{order.company}</span>
            </div>
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={order.amountInr} className="triple-price triple-price--end" />
            </div>
            {order.transactionId ? (
              <div className="summary-row">
                <span>Txn / UTR</span>
                <span>{order.transactionId}</span>
              </div>
            ) : null}
            {policyBlock}
            <div className="btn-row mt-1">
              <Link to={isFastag ? "/recharge/fastag" : "/bills"} className="btn btn-sea">
                Pay another
              </Link>
              <Link to="/bookings" className="btn btn-ghost">
                My bookings
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === "failed" && order) {
    return (
      <div className="page page-support-clear-mobile">
        <div className="shell page-hero">
          <span className="eyebrow">{pageEyebrow}</span>
          <h1>Payment failed</h1>
          <p>
            Order No. {order.orderNo}
            {order.refundPending ? " — refund pending." : "."}
          </p>
        </div>
        <div className="shell">
          <div className="panel" style={{ maxWidth: 520 }}>
            <p className="error-text">
              Provider could not complete this {isFastag ? "FASTag" : "bill"}. We will refund after
              admin confirms.
            </p>
            <div className="btn-row mt-1">
              <button type="button" className="btn btn-sea" onClick={() => setStep("form")}>
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === "PENDING_PI_PAYMENT" && fetched && amountInr != null) {
    return (
      <div className="page page-support-clear-mobile">
        <div className="shell page-hero">
          <span className="eyebrow">{pageEyebrow}</span>
          <h1>Pay with Pi</h1>
          <p>
            {selectedBiller?.billerName} · {pageTitle}
          </p>
          <Steps
            items={[
              { label: "Biller", state: "done" },
              { label: "Bill", state: "done" },
              { label: "Pay", state: "active" },
              { label: "Process", state: "todo" },
            ]}
          />
        </div>
        <div className="shell">
          <form className="panel" style={{ maxWidth: 520 }} onSubmit={onIHavePaid}>
            {billTestMode && typedCustomerName ? (
              <div className="summary-row">
                <span>Name</span>
                <span>{typedCustomerName}</span>
              </div>
            ) : null}
            <div className="summary-row summary-row-stack">
              <span>Amount</span>
              <TriplePrice inr={amountInr} className="triple-price triple-price--end" />
            </div>
            <p className="pay-note">
              ≈ {formatPi(amountPi)} π · {formatPiUsdRate()}
              {isPiSandbox() ? " · sandbox" : ""}
            </p>
            {payNotice ? (
              <PaymentProcessingNote />
            ) : error ? (
              <p className="error-text">{hideProviderBrand(error, "Could not complete this payment.")}</p>
            ) : null}
            <div className="btn-row mt-1">
              <button type="submit" className="btn btn-sea" disabled={processing || !inPiBrowser()}>
                {processing || payNotice
                  ? "Processing your payment"
                  : inPiBrowser()
                    ? "I Have Paid"
                    : "I Have Paid (open in Pi Browser)"}
              </button>
              {canSandboxDemo ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={processing}
                  onClick={() => void onSandboxDemo()}
                >
                  Local demo (no Pi)
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-ghost"
                disabled={processing}
                onClick={() => setStep("form")}
              >
                Back
              </button>
            </div>
            {policyBlock}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="page page-support-clear-mobile">
      <div className="shell page-hero">
        <span className="eyebrow">{pageEyebrow}</span>
        <h1>{pageTitle}</h1>
        <p>
          {isFastag
            ? "Choose your FASTag issuer, fetch the tag balance bill, then pay with Pi."
            : "Choose your biller, fetch the outstanding bill, then pay securely with Pi."}
        </p>
        {!isFastag ? (
          <p className="pay-note">
            <Link to="/bills">All bill categories</Link>
          </p>
        ) : null}
        <Steps
          items={[
            { label: "Biller", state: "active" },
            { label: "Bill", state: fetched ? "done" : "todo" },
            { label: "Pay", state: "todo" },
            { label: "Process", state: "todo" },
          ]}
        />
      </div>

      <div className="shell">
        <form className="panel" style={{ maxWidth: 560 }} onSubmit={fetched ? onProceed : onFetchBill}>
          <div className="field full">
            <label htmlFor="bp-biller">Biller / operator</label>
            {categorySlug === "education-fees" ? (
              <EducationFeesBillerPicker
                billers={billers}
                loading={billersLoading}
                selectedId={billerId}
                disabled={billersLoading || !billers.length}
                onSelect={setBillerId}
              />
            ) : (
              <select
                id="bp-biller"
                value={billerId}
                onChange={(e) => setBillerId(e.target.value)}
                required
                disabled={billersLoading || !billers.length}
              >
                <option value="">
                  {billersLoading ? "Loading billers…" : billers.length ? "Select biller" : "No billers"}
                </option>
                {billers.map((b) => (
                  <option key={b.billerId} value={b.billerId}>
                    {b.billerName}
                  </option>
                ))}
              </select>
            )}
          </div>
          {billersError ? <p className="error-text">{hideProviderBrand(billersError, "Could not load billers.")}</p> : null}

          {categorySlug === "education-fees" && selectedBiller ? (
            <div className="edu-biller-selected">
              <p className="edu-biller-selected-name">{selectedBiller.billerName}</p>
              <p className="edu-biller-selected-id">{selectedBiller.billerId}</p>
            </div>
          ) : null}

          {detailsLoading ? <p className="pay-note">Loading biller fields…</p> : null}
          {details && !details.ok ? (
            <p className="error-text">{hideProviderBrand(details.error, "Biller details unavailable.")}</p>
          ) : null}

          {details?.ok
            ? details.params.map((p) => (
                <div className="field full" key={p.paramName}>
                  <label htmlFor={`bp-${p.paramName}`}>{p.paramName}</label>
                  {p.values && p.values.length ? (
                    <select
                      id={`bp-${p.paramName}`}
                      value={paramValues[p.paramName] || ""}
                      onChange={(e) =>
                        setParamValues((prev) => ({ ...prev, [p.paramName]: e.target.value }))
                      }
                      required={!p.optional}
                    >
                      <option value="">Select</option>
                      {p.values.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`bp-${p.paramName}`}
                      value={paramValues[p.paramName] || ""}
                      onChange={(e) =>
                        setParamValues((prev) => ({ ...prev, [p.paramName]: e.target.value }))
                      }
                      required={!p.optional}
                      inputMode={p.dataType?.toUpperCase() === "NUMERIC" ? "numeric" : "text"}
                    />
                  )}
                </div>
              ))
            : null}

          {details?.ok ? (
            <>
              <div className="field full">
                <label htmlFor="bp-mobile">Customer mobile</label>
                <input
                  id="bp-mobile"
                  value={customerMobile}
                  onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric"
                  required
                  placeholder="10-digit mobile"
                />
              </div>
              <div className="field full">
                <label htmlFor="bp-email">Email (optional)</label>
                <input
                  id="bp-email"
                  type="email"
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  placeholder="for receipt"
                />
              </div>
              {details.walletAllowed ? null : (
                <p className="error-text">
                  This biller is not available for bill pay right now. Prefer another biller if listed.
                </p>
              )}
            </>
          ) : null}

          {fetched?.ok ? (
            <div className="mt-1" style={{ borderTop: "1px solid var(--line)", paddingTop: "1rem" }}>
              <h2 style={{ fontSize: "1.05rem", marginTop: 0 }}>Bill details</h2>
              {billTestMode ? (
                <div className="field full">
                  <label htmlFor="bp-name">Name</label>
                  <input
                    id="bp-name"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value.slice(0, 80))}
                    required
                    placeholder="Enter customer name"
                    autoComplete="name"
                  />
                </div>
              ) : fetched.customerName ? (
                <div className="summary-row">
                  <span>Name</span>
                  <span>{fetched.customerName}</span>
                </div>
              ) : null}
              {fetched.billNumber ? (
                <div className="summary-row">
                  <span>Bill no.</span>
                  <span>{fetched.billNumber}</span>
                </div>
              ) : null}
              {(billTestMode || fetched.dueDate) ? (
                <div className="summary-row">
                  <span>Due</span>
                  <span>{billTestMode ? "-" : fetched.dueDate}</span>
                </div>
              ) : null}
              {billTestMode ? (
                <div className="field full mt-1">
                  <label htmlFor="bp-amount">Bill Amount</label>
                  <input
                    id="bp-amount"
                    value={typedAmount}
                    onChange={(e) => setTypedAmount(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric"
                    required
                    placeholder="Enter amount in ₹"
                  />
                  {typedAmountInr != null ? (
                    <TriplePrice inr={typedAmountInr} className="triple-price mt-055" />
                  ) : null}
                </div>
              ) : (
                <div className="summary-row summary-row-stack">
                  <span>Amount</span>
                  <TriplePrice
                    inr={fetched.amountInr || 0}
                    className="triple-price triple-price--end"
                  />
                </div>
              )}
              <label className="recharge-confirm mt-1">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>I have checked the biller and amount</span>
              </label>
            </div>
          ) : null}

          {error ? <p className="error-text">{hideProviderBrand(error, "Could not complete this step.")}</p> : null}

          <div className="btn-row mt-1">
            {fetched?.ok ? (
              <>
                <button type="submit" className="btn btn-sea">
                  Proceed to Pi payment
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setFetched(null);
                    setTypedAmount("");
                    setTypedName("");
                    setConfirmed(false);
                  }}
                >
                  Re-fetch bill
                </button>
              </>
            ) : (
              <button
                type="submit"
                className="btn btn-sea"
                disabled={fetching || !details?.ok || !billerId}
              >
                {fetching ? "Fetching…" : "Fetch bill"}
              </button>
            )}
          </div>
          {policyBlock}
        </form>
      </div>
    </div>
  );
}

export function FastagRecharge() {
  return (
    <BillPayment
      fixedCategory={FASTAG_SLUG}
      serviceType="fastag"
      eyebrow="Recharge"
      title="FASTag"
    />
  );
}
