import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import {
  isFinanceAdminOrder,
  isRechargeOrderPending,
  isUtilityBillAdminOrder,
  pendingCountFromAdminPayload,
  readAdminStatusCounts,
} from "../lib/adminPending";
import { TriplePrice } from "../components/TriplePrice";
import { hideProviderBrand } from "../lib/hideProviderBrand";

type ServiceFilter = "mobile" | "dth" | "bill" | "fastag";
type FinanceFilter = "loan-repayment" | "insurance" | "credit-card" | "education-fees";
type StatusFilter = "all" | "pending" | "success" | "failed";
type AdminPanel = "recharge" | "bill" | "finance";

type AdminOrder = {
  orderNo: number;
  mobile: string;
  subscriberId?: string;
  company: string;
  circle?: string;
  serviceType?: string;
  customerMobile?: string;
  amountInr: number;
  paymentMethod: string;
  status: string;
  refundPending?: boolean;
  transactionId: string;
  isNew: boolean;
  hasScreenshot: boolean;
  createdAt: string;
  completedAt?: string | null;
  notifyEmailSent?: boolean;
  notifyWhatsappSent?: boolean;
  notifyError?: string;
  pay2allClientId?: string;
  pay2allTxnId?: string;
  pay2allUtr?: string;
  pay2allLastMessage?: string;
  bbpsCategory?: string;
  bbpsBillerId?: string;
  bbpsReferenceId?: string;
  bbpsCustomerName?: string;
  bbpsBillNumber?: string;
  bbpsDueDate?: string;
  bbpsPaymentBy?: string;
};

function orderServiceType(o: AdminOrder): ServiceFilter {
  const st = String(o.serviceType || "mobile").toLowerCase();
  if (st === "dth") return "dth";
  if (st === "bill") return "bill";
  if (st === "fastag") return "fastag";
  return "mobile";
}

function financeCategory(o: AdminOrder): FinanceFilter | "" {
  const slug = String(o.bbpsCategory || "")
    .trim()
    .toLowerCase();
  if (slug === "loan-repayment" || slug === "insurance" || slug === "credit-card" || slug === "education-fees") return slug;
  return "";
}

function serviceTypeLabel(st: string) {
  const s = String(st || "mobile").toLowerCase();
  if (s === "dth") return "DTH";
  if (s === "bill") return "Bill";
  if (s === "fastag") return "FASTag";
  if (s === "loan-repayment") return "Loan Repayment";
  if (s === "insurance") return "Insurance";
  if (s === "credit-card") return "Credit Card";
  if (s === "education-fees") return "Education Fees";
  if (s === "finance") return "Finance";
  return "Mobile";
}

function orderTypeLabel(o: AdminOrder) {
  if (isFinanceAdminOrder(o)) {
    const cat = financeCategory(o);
    return cat ? serviceTypeLabel(cat) : "Finance";
  }
  return serviceTypeLabel(o.serviceType || "mobile");
}

/** Bucket for All / Pending / Success / Failed filters (refund-pending → Failed). */
function rechargeStatusBucket(o: AdminOrder): Exclude<StatusFilter, "all"> {
  if (isRechargeOrderPending(o.status)) return "pending";
  const s = String(o.status || "").toUpperCase();
  if (s === "SUCCESSFUL") return "success";
  return "failed";
}

function formatWhen(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString();
}

type Draft = {
  transactionId: string;
  file: File | null;
  busy: boolean;
  error: string;
  status: string;
};

type ServiceScope = "all" | ServiceFilter;
type FinanceScope = "all" | FinanceFilter;

type Props = {
  adminKey?: string;
  embedded?: boolean;
  /** Finance panel lists Loan Repayment, Insurance, Credit Card, and Education Fees. Bill panel lists utility bills. */
  panel?: AdminPanel;
  /** Hub Recharge: hide Finance bills so they are operated on the Finance tab. */
  splitFinance?: boolean;
  /** Hub Recharge: hide utility bills so they are operated on the Bill Payment tab. */
  splitBills?: boolean;
  /** Hub pending icon controls which status list is open. */
  statusFilter?: StatusFilter;
  onStatusFilterChange?: (next: StatusFilter) => void;
  /** "all" lists every recharge service. Omit to keep the in-page default (mobile). */
  serviceScope?: ServiceScope;
  onServiceScopeChange?: (next: ServiceScope) => void;
  financeScope?: FinanceScope;
  onFinanceScopeChange?: (next: FinanceScope) => void;
  /** Pending count for this panel. */
  onPendingCount?: (count: number) => void;
  /** Hub poll / Refresh counts bumps this so the list reloads. */
  refreshToken?: number;
};

function statusBadgeClass(status: string, refundPending?: boolean) {
  const s = status.toUpperCase();
  if (s === "PENDING" || s === "PROVIDER_PENDING") return "badge badge-amber";
  if (s === "FAILED" || s === "REFUND_PENDING" || refundPending) return "badge badge-sample";
  return "badge";
}

function statusLabel(status: string, refundPending?: boolean) {
  if (status === "PROVIDER_PENDING") return "PROVIDER PENDING";
  if (status === "REFUND_PENDING") return "REFUND PENDING";
  if (status === "FAILED" && refundPending) return "FAILED · REFUND PENDING";
  return status;
}

/**
 * Admin Recharge orders: Mobile, DTH, and FASTag.
 * Utility bills and Finance stay on their Operations tabs.
 * Approve & Recharge only on PENDING (never on finished — no double recharge).
 */
export function AdminRechargeOrders({
  adminKey: keyProp,
  embedded = false,
  panel = "recharge",
  splitFinance = false,
  splitBills = false,
  statusFilter: statusFilterProp,
  onStatusFilterChange,
  serviceScope: serviceScopeProp,
  onServiceScopeChange,
  financeScope: financeScopeProp,
  onFinanceScopeChange,
  onPendingCount,
  refreshToken = 0,
}: Props) {
  const [adminKey, setAdminKey] = useState(() => {
    if (keyProp) return keyProp;
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  /** Standalone /admin/recharge-orders matches Operations Recharge: Mobile, DTH, FASTag. */
  const splitFinanceOn = splitFinance || (!embedded && panel === "recharge");
  const splitBillsOn = splitBills || (!embedded && panel === "recharge");
  const [serviceScopeState, setServiceScopeState] = useState<ServiceScope>("mobile");
  const [financeScopeState, setFinanceScopeState] = useState<FinanceScope>("loan-repayment");
  const [statusFilterState, setStatusFilterState] = useState<StatusFilter>("all");
  const serviceScope = serviceScopeProp ?? serviceScopeState;
  const financeScope = financeScopeProp ?? financeScopeState;
  const statusFilter = statusFilterProp ?? statusFilterState;
  function selectStatus(next: StatusFilter) {
    onStatusFilterChange?.(next);
    if (statusFilterProp === undefined) setStatusFilterState(next);
  }
  function selectService(next: ServiceScope) {
    onServiceScopeChange?.(next);
    if (serviceScopeProp === undefined) setServiceScopeState(next);
  }
  function selectFinance(next: FinanceScope) {
    onFinanceScopeChange?.(next);
    if (financeScopeProp === undefined) setFinanceScopeState(next);
  }
  const [pay2allConfigured, setPay2allConfigured] = useState(false);
  const [pay2allMode, setPay2allMode] = useState("");
  const [notifyEnv, setNotifyEnv] = useState<{
    emailConfigured?: boolean;
    whatsappConfigured?: boolean;
  } | null>(null);
  const [listError, setListError] = useState("");
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});

  const panelOrders = useMemo(() => {
    if (panel === "finance") return orders.filter((o) => isFinanceAdminOrder(o));
    if (panel === "bill") return orders.filter((o) => isUtilityBillAdminOrder(o));
    return orders.filter((o) => {
      if (splitFinanceOn && isFinanceAdminOrder(o)) return false;
      if (splitBillsOn && isUtilityBillAdminOrder(o)) return false;
      return true;
    });
  }, [orders, panel, splitFinanceOn, splitBillsOn]);
  const byService = useMemo(() => {
    if (panel === "finance") {
      if (financeScope === "all") return panelOrders;
      return panelOrders.filter((o) => financeCategory(o) === financeScope);
    }
    if (panel === "bill") return panelOrders;
    return serviceScope === "all"
      ? panelOrders
      : panelOrders.filter((o) => orderServiceType(o) === serviceScope);
  }, [panelOrders, panel, financeScope, serviceScope]);
  const mobileCount = useMemo(
    () => panelOrders.filter((o) => orderServiceType(o) === "mobile").length,
    [panelOrders],
  );
  const dthCount = useMemo(
    () => panelOrders.filter((o) => orderServiceType(o) === "dth").length,
    [panelOrders],
  );
  const billCount = useMemo(
    () =>
      panelOrders.filter(
        (o) => orderServiceType(o) === "bill" && !(splitFinanceOn && isFinanceAdminOrder(o)),
      ).length,
    [panelOrders, splitFinanceOn],
  );
  const fastagCount = useMemo(
    () => panelOrders.filter((o) => orderServiceType(o) === "fastag").length,
    [panelOrders],
  );
  const loanCount = useMemo(
    () => panelOrders.filter((o) => financeCategory(o) === "loan-repayment").length,
    [panelOrders],
  );
  const insuranceCount = useMemo(
    () => panelOrders.filter((o) => financeCategory(o) === "insurance").length,
    [panelOrders],
  );
  const creditCardCount = useMemo(
    () => panelOrders.filter((o) => financeCategory(o) === "credit-card").length,
    [panelOrders],
  );
  const educationFeesCount = useMemo(
    () => panelOrders.filter((o) => financeCategory(o) === "education-fees").length,
    [panelOrders],
  );
  const statusCounts = useMemo(() => {
    const counts = { all: byService.length, pending: 0, success: 0, failed: 0 };
    for (const o of byService) counts[rechargeStatusBucket(o)] += 1;
    return counts;
  }, [byService]);
  const visibleOrders = useMemo(() => {
    const filtered =
      statusFilter === "all"
        ? byService
        : byService.filter((o) => rechargeStatusBucket(o) === statusFilter);
    // Newest first (API already sorts; keep stable if client mutates).
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [byService, statusFilter]);

  useEffect(() => {
    if (keyProp) setAdminKey(keyProp);
  }, [keyProp]);

  const load = useCallback(async () => {
    setListError("");
    const key = (keyProp || adminKey).trim();
    if (!key) {
      setListError("Enter the admin key.");
      return;
    }
    try {
      sessionStorage.setItem("sh_flight_admin_key", key);
    } catch {
      /* ignore */
    }
    await ensureCsrfToken();
    const res = await fetch("/api/recharge-orders?admin=1", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "X-Admin-Key": key,
        ...browserSessionHeaders(),
      },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      orders?: AdminOrder[];
      counts?: unknown;
      financeCounts?: unknown;
      billCounts?: unknown;
      opsRechargeCounts?: unknown;
      pay2allConfigured?: boolean;
      pay2allMode?: string;
      notifyEnv?: { emailConfigured?: boolean; whatsappConfigured?: boolean };
      env?: { emailConfigured?: boolean; whatsappConfigured?: boolean };
    };
    if (!res.ok || !data.ok) {
      setOrders((prev) => {
        if (prev.length === 0) setListError(data.error || "Could not load orders.");
        return prev;
      });
      return;
    }
    const rows = data.orders || [];
    setOrders(rows);
    setPay2allConfigured(Boolean(data.pay2allConfigured));
    setPay2allMode(String(data.pay2allMode || ""));
    setNotifyEnv(data.notifyEnv || data.env || null);
    const payload = data as Record<string, unknown>;
    if (panel === "finance" || panel === "bill" || splitFinanceOn || splitBillsOn) {
      const split = readAdminStatusCounts(
        panel === "finance"
          ? payload.financeCounts
          : panel === "bill"
            ? payload.billCounts
            : payload.opsRechargeCounts,
      );
      const fallback = rows.filter((o) => {
        if (!isRechargeOrderPending(o.status)) return false;
        if (panel === "finance") return isFinanceAdminOrder(o);
        if (panel === "bill") return isUtilityBillAdminOrder(o);
        if (splitFinanceOn && isFinanceAdminOrder(o)) return false;
        if (splitBillsOn && isUtilityBillAdminOrder(o)) return false;
        return true;
      }).length;
      onPendingCount?.(split ? split.pending : fallback);
    } else {
      onPendingCount?.(
        pendingCountFromAdminPayload(
          payload,
          rows.filter((o) => isRechargeOrderPending(o.status)).length,
        ),
      );
    }
  }, [adminKey, keyProp, onPendingCount, panel, splitFinanceOn, splitBillsOn]);

  useEffect(() => {
    if (embedded && (keyProp || adminKey).trim()) {
      void load();
    }
  }, [embedded, keyProp, adminKey, load, refreshToken]);

  function draftFor(orderNo: number): Draft {
    return (
      drafts[orderNo] || {
        transactionId: "",
        file: null,
        busy: false,
        error: "",
        status: "",
      }
    );
  }

  function patchDraft(orderNo: number, patch: Partial<Draft>) {
    setDrafts((prev) => ({
      ...prev,
      [orderNo]: { ...draftFor(orderNo), ...patch },
    }));
  }

  async function fileToBase64(file: File) {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
    return btoa(binary);
  }

  async function postComplete(orderNo: number, body: Record<string, unknown>) {
    const d = draftFor(orderNo);
    const key = (keyProp || adminKey).trim();
    patchDraft(orderNo, { busy: true, error: "", status: "" });
    try {
      await ensureCsrfToken();
      const payload: Record<string, unknown> = { orderNo, ...body };
      if (d.file) {
        payload.screenshotBase64 = await fileToBase64(d.file);
        payload.screenshotFilename = d.file.name;
        payload.screenshotContentType = d.file.type || "image/jpeg";
      }
      const res = await fetch("/api/recharge-orders/complete", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Admin-Key": key,
          ...browserSessionHeaders(),
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; order?: AdminOrder };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Update failed.");
      }
      const st = data.order?.status || "";
      const refund = data.order?.refundPending ? " · refund pending" : "";
      patchDraft(orderNo, {
        busy: false,
        status: st ? `Updated → ${st}${refund}.` : "Updated.",
        transactionId: "",
        file: null,
      });
      await load();
    } catch (err) {
      patchDraft(orderNo, {
        busy: false,
        error: err instanceof Error ? err.message : "Update failed.",
      });
    }
  }

  function onUnlock(e: FormEvent) {
    e.preventDefault();
    void load();
  }

  return (
    <div className={embedded ? undefined : "page"}>
      {!embedded && (
        <div className="shell page-hero">
          <span className="eyebrow">Admin</span>
          <h1>Recharge</h1>
          <p>
            {pay2allConfigured
              ? "Mobile, DTH, and FASTag. Verify Pi, then Approve. Until the recharge wallet is marked ready, Approve shows success and does not send the recharge. After that flag is on, Approve sends it once."
              : "Mobile, DTH, and FASTag. Enter Transaction ID, upload a screenshot, then mark Successful or Failed. Same admin key as flight tickets (FLIGHT_TICKET_ADMIN_KEY)."}
          </p>
        </div>
      )}

      <div className={embedded ? undefined : "shell"}>
        {!embedded && (
          <form className="panel" onSubmit={onUnlock} style={{ maxWidth: 520 }}>
            <div className="field full">
              <label htmlFor="rc-admin-key">Admin key</label>
              <input
                id="rc-admin-key"
                type="password"
                autoComplete="off"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary mt-115">
              Load orders
            </button>
            {listError && <p className="error-text">{hideProviderBrand(listError, "Could not load orders.")}</p>}
            {notifyEnv && (
              <p className="pay-note mt-085">
                Notifications: email {notifyEnv.emailConfigured ? "configured" : "not configured"};
                WhatsApp {notifyEnv.whatsappConfigured ? "configured" : "not configured"}. Orders
                still appear here with a New badge when PENDING.
                {pay2allConfigured ? ` Provider: on (${pay2allMode || "LIVE"}).` : " Provider: off."}
              </p>
            )}
          </form>
        )}

        {embedded && (
          <>
            <h2>{panel === "finance" ? "Finance" : panel === "bill" ? "Bill Payment" : "Recharge"}</h2>
            {listError && <p className="error-text">{hideProviderBrand(listError, "Could not load orders.")}</p>}
            {notifyEnv && (
              <p className="pay-note">
                Notifications: email {notifyEnv.emailConfigured ? "configured" : "not configured"};
                WhatsApp {notifyEnv.whatsappConfigured ? "configured" : "not configured"}.
                {pay2allConfigured ? ` Provider: on (${pay2allMode || "LIVE"}).` : " Provider: off."}
              </p>
            )}
          </>
        )}

        {embedded ? (
          <>
            {panel === "bill" ? null : panel === "finance" ? (
              <div className="search-tabs mt-1" role="tablist" aria-label="Finance type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={financeScope === "loan-repayment"}
                  onClick={() => {
                    selectFinance("loan-repayment");
                    selectStatus("all");
                  }}
                >
                  Loan Repayment ({loanCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={financeScope === "insurance"}
                  onClick={() => {
                    selectFinance("insurance");
                    selectStatus("all");
                  }}
                >
                  Insurance ({insuranceCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={financeScope === "credit-card"}
                  onClick={() => {
                    selectFinance("credit-card");
                    selectStatus("all");
                  }}
                >
                  Credit Card ({creditCardCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={financeScope === "education-fees"}
                  onClick={() => {
                    selectFinance("education-fees");
                    selectStatus("all");
                  }}
                >
                  Education Fees ({educationFeesCount})
                </button>
              </div>
            ) : (
              <div className="search-tabs mt-1" role="tablist" aria-label="Recharge type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={serviceScope === "mobile"}
                  onClick={() => {
                    selectService("mobile");
                    selectStatus("all");
                  }}
                >
                  Mobile Recharge ({mobileCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={serviceScope === "dth"}
                  onClick={() => {
                    selectService("dth");
                    selectStatus("all");
                  }}
                >
                  DTH Recharge ({dthCount})
                </button>
                {splitBillsOn ? null : (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={serviceScope === "bill"}
                    onClick={() => {
                      selectService("bill");
                      selectStatus("all");
                    }}
                  >
                    Bill Payment ({billCount})
                  </button>
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={serviceScope === "fastag"}
                  onClick={() => {
                    selectService("fastag");
                    selectStatus("all");
                  }}
                >
                  FASTag ({fastagCount})
                </button>
              </div>
            )}
            <div className="search-tabs mt-085" role="tablist" aria-label="Order status">
              {(
                [
                  ["all", "All"],
                  ["pending", "Pending"],
                  ["success", "Success"],
                  ["failed", "Failed"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === id}
                  onClick={() => selectStatus(id)}
                >
                  {label} ({statusCounts[id]})
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="admin-recharge-toolbar search-tabs mt-125">
              <Link to="/" className="btn btn-ghost admin-recharge-home">
                Home
              </Link>
              <div className="admin-recharge-count-pair" role="tablist" aria-label="Pending orders">
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === "pending"}
                  onClick={() => selectStatus("pending")}
                >
                  Pending ({statusCounts.pending})
                </button>
              </div>
              <div className="admin-recharge-status-tabs" role="tablist" aria-label="Order status">
                {(
                  [
                    ["all", "All"],
                    ["success", "Success"],
                    ["failed", "Failed"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === id}
                    onClick={() => selectStatus(id)}
                  >
                    {label} ({statusCounts[id]})
                  </button>
                ))}
              </div>
            </div>

            <div className="search-tabs mt-085" role="tablist" aria-label="Recharge type">
              <button
                type="button"
                role="tab"
                aria-selected={serviceScope === "mobile"}
                onClick={() => {
                  selectService("mobile");
                  selectStatus("all");
                }}
              >
                Mobile Recharge ({mobileCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={serviceScope === "dth"}
                onClick={() => {
                  selectService("dth");
                  selectStatus("all");
                }}
              >
                DTH Recharge ({dthCount})
              </button>
              {splitBillsOn ? null : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={serviceScope === "bill"}
                  onClick={() => {
                    selectService("bill");
                    selectStatus("all");
                  }}
                >
                  Bill Payment ({billCount})
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={serviceScope === "fastag"}
                onClick={() => {
                  selectService("fastag");
                  selectStatus("all");
                }}
              >
                FASTag ({fastagCount})
              </button>
            </div>
            <p className="pay-note mt-085">
              Utility bill orders:{" "}
              <Link to="/admin">Operations Bill Payment</Link>. Finance orders:{" "}
              <Link to="/admin">Operations Finance</Link>.
            </p>
          </>
        )}

        <div className="listing-grid mt-1">
          {visibleOrders.length === 0 ? (
            <p className="pay-note">
              No{" "}
              {panel === "finance"
                ? financeScope === "all"
                  ? ""
                  : `${serviceTypeLabel(financeScope)} `
                : panel === "bill"
                  ? "Bill "
                  : serviceScope === "all"
                    ? ""
                    : `${serviceTypeLabel(serviceScope)} `}
              {statusFilter === "all" ? "" : `${statusFilter} `}
              orders yet.
            </p>
          ) : null}
          {visibleOrders.map((o) => {
            const d = draftFor(o.orderNo);
            const showRefundActions =
              o.status === "REFUND_PENDING" ||
              o.status === "FAILED" ||
              Boolean(o.refundPending);
            const pay2allTxn = o.pay2allTxnId || o.pay2allUtr || o.transactionId || "";
            return (
              <article key={o.orderNo} className="panel">
                <div className="summary-row">
                  <span>Order No. {o.orderNo}</span>
                  <span>
                    {o.isNew && o.status === "PENDING" ? (
                      <span className="badge badge-amber">New</span>
                    ) : null}{" "}
                    <span className={statusBadgeClass(o.status, o.refundPending)}>
                      {statusLabel(o.status, o.refundPending)}
                    </span>
                  </span>
                </div>
                <div className="summary-row">
                  <span>Date / time</span>
                  <span>{formatWhen(o.createdAt)}</span>
                </div>
                <div className="summary-row">
                  <span>Type</span>
                  <span>{orderTypeLabel(o)}</span>
                </div>
                <div className="summary-row">
                  <span>
                    {o.serviceType === "dth"
                      ? "VC / Subscriber"
                      : o.serviceType === "bill" || o.serviceType === "fastag"
                        ? "Account"
                        : "Number"}
                  </span>
                  <span>{o.mobile}</span>
                </div>
                <div className="summary-row">
                  <span>
                    {o.serviceType === "bill" || o.serviceType === "fastag" ? "Biller" : "Operator"}
                  </span>
                  <span>{o.company}</span>
                </div>
                {o.bbpsCategory ? (
                  <div className="summary-row">
                    <span>Category</span>
                    <span>{o.bbpsCategory}</span>
                  </div>
                ) : null}
                {o.bbpsBillNumber ? (
                  <div className="summary-row">
                    <span>Bill no.</span>
                    <span>{o.bbpsBillNumber}</span>
                  </div>
                ) : null}
                {o.bbpsCustomerName ? (
                  <div className="summary-row">
                    <span>Bill name</span>
                    <span>{o.bbpsCustomerName}</span>
                  </div>
                ) : null}
                {(o.serviceType === "dth" ||
                  o.serviceType === "bill" ||
                  o.serviceType === "fastag") &&
                o.customerMobile ? (
                  <div className="summary-row">
                    <span>Customer mobile</span>
                    <span>{o.customerMobile}</span>
                  </div>
                ) : null}
                {o.circle ? (
                  <div className="summary-row">
                    <span>Circle</span>
                    <span>{o.circle}</span>
                  </div>
                ) : null}
                {o.bbpsPaymentBy === "gateway" ? (
                  <p className="pay-note mt-055">
                    Gateway-only biller — use manual Successful/Failed (wallet Approve disabled).
                  </p>
                ) : null}
                <div className="summary-row summary-row-stack">
                  <span>Amount</span>
                  <TriplePrice inr={o.amountInr} className="triple-price triple-price--end" />
                </div>
                <div className="summary-row">
                  <span>Payment</span>
                  <span>{o.paymentMethod}</span>
                </div>
                {pay2allTxn ? (
                  <div className="summary-row">
                    <span>Provider txn</span>
                    <span>{pay2allTxn}</span>
                  </div>
                ) : null}
                {o.pay2allClientId ? (
                  <div className="summary-row">
                    <span>Provider ref</span>
                    <span>{o.pay2allClientId}</span>
                  </div>
                ) : null}
                {o.pay2allLastMessage || o.notifyError ? (
                  <p
                    className={`pay-note mt-055${
                      rechargeStatusBucket(o) === "failed" ? " error-text" : ""
                    }`}
                  >
                    {hideProviderBrand(o.pay2allLastMessage || o.notifyError, "Provider update")}
                  </p>
                ) : null}

                {o.status === "PENDING" ? (
                  <div className="form-grid mt-1">
                    {!pay2allConfigured ? (
                      <div className="field full">
                        <label htmlFor={`txn-${o.orderNo}`}>Transaction ID</label>
                        <input
                          id={`txn-${o.orderNo}`}
                          value={d.transactionId}
                          onChange={(e) => patchDraft(o.orderNo, { transactionId: e.target.value })}
                          placeholder="Operator / txn id"
                        />
                      </div>
                    ) : null}
                    <div className="field full">
                      <label htmlFor={`shot-${o.orderNo}`}>Upload Screenshot</label>
                      <input
                        id={`shot-${o.orderNo}`}
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          patchDraft(o.orderNo, { file: e.target.files?.[0] || null })
                        }
                      />
                    </div>
                    {d.error && <p className="error-text">{hideProviderBrand(d.error, "Update failed.")}</p>}
                    {d.status && <p className="pay-note">{hideProviderBrand(d.status)}</p>}
                    <div className="btn-row">
                      {pay2allConfigured && o.bbpsPaymentBy !== "gateway" ? (
                        <button
                          type="button"
                          className="btn btn-sea"
                          disabled={d.busy}
                          onClick={() =>
                            void postComplete(o.orderNo, {
                              action: "submit-pay2all",
                              status: "SUCCESSFUL",
                            })
                          }
                        >
                          {o.serviceType === "bill" || o.serviceType === "fastag"
                            ? "Approve & Pay bill"
                            : "Approve & Recharge"}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-sea"
                            disabled={d.busy}
                            onClick={() =>
                              void postComplete(o.orderNo, {
                                status: "SUCCESSFUL",
                                transactionId: d.transactionId.trim(),
                              })
                            }
                          >
                            Mark As Successful
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            disabled={d.busy}
                            onClick={() => void postComplete(o.orderNo, { status: "FAILED" })}
                          >
                            Mark As Failed
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : o.status === "PROVIDER_PENDING" ? (
                  <div className="mt-1">
                    {d.error && <p className="error-text">{hideProviderBrand(d.error, "Update failed.")}</p>}
                    {d.status && <p className="pay-note">{hideProviderBrand(d.status)}</p>}
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn btn-sea"
                        disabled={d.busy}
                        onClick={() => void postComplete(o.orderNo, { action: "check-status" })}
                      >
                        Check provider status
                      </button>
                    </div>
                  </div>
                ) : showRefundActions && o.status !== "REFUNDED" && o.status !== "SUCCESSFUL" ? (
                  <div className="mt-1">
                    {d.error && <p className="error-text">{hideProviderBrand(d.error, "Update failed.")}</p>}
                    {d.status && <p className="pay-note">{hideProviderBrand(d.status)}</p>}
                    <div className="btn-row">
                      {pay2allConfigured && o.pay2allClientId && o.status !== "REFUNDED" ? (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={d.busy}
                          onClick={() => void postComplete(o.orderNo, { action: "check-status" })}
                        >
                          Re-check provider status
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn btn-sea"
                        disabled={d.busy}
                        onClick={() => void postComplete(o.orderNo, { action: "mark-refunded" })}
                      >
                        Mark refunded
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="pay-note mt-085">
                    Completed {o.completedAt ? new Date(o.completedAt).toLocaleString() : ""}.
                    {o.hasScreenshot ? " Screenshot on file." : ""}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
