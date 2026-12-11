import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import { TriplePrice } from "../components/TriplePrice";

type ServiceFilter = "mobile" | "dth";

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
};

function orderServiceType(o: AdminOrder): ServiceFilter {
  return String(o.serviceType || "mobile").toLowerCase() === "dth" ? "dth" : "mobile";
}

type Draft = {
  transactionId: string;
  file: File | null;
  busy: boolean;
  error: string;
  status: string;
};

type Props = {
  adminKey?: string;
  embedded?: boolean;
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
 * Admin hub Recharge tab: Mobile + DTH sub-sections for PENDING orders.
 * With Pay2All: Approve & Recharge / Check status / Mark refunded.
 * Without: Mark Successful / Failed (manual txn id) — unchanged.
 */
export function AdminRechargeOrders({ adminKey: keyProp, embedded = false }: Props) {
  const [adminKey, setAdminKey] = useState(() => {
    if (keyProp) return keyProp;
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>("mobile");
  const [pay2allConfigured, setPay2allConfigured] = useState(false);
  const [pay2allMode, setPay2allMode] = useState("");
  const [notifyEnv, setNotifyEnv] = useState<{
    emailConfigured?: boolean;
    whatsappConfigured?: boolean;
  } | null>(null);
  const [listError, setListError] = useState("");
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});

  const mobileCount = useMemo(
    () => orders.filter((o) => orderServiceType(o) === "mobile").length,
    [orders],
  );
  const dthCount = useMemo(
    () => orders.filter((o) => orderServiceType(o) === "dth").length,
    [orders],
  );
  const visibleOrders = useMemo(
    () => orders.filter((o) => orderServiceType(o) === serviceFilter),
    [orders, serviceFilter],
  );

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
      pay2allConfigured?: boolean;
      pay2allMode?: string;
      notifyEnv?: { emailConfigured?: boolean; whatsappConfigured?: boolean };
      env?: { emailConfigured?: boolean; whatsappConfigured?: boolean };
    };
    if (!res.ok || !data.ok) {
      setListError(data.error || "Could not load orders.");
      return;
    }
    setOrders(data.orders || []);
    setPay2allConfigured(Boolean(data.pay2allConfigured));
    setPay2allMode(String(data.pay2allMode || ""));
    setNotifyEnv(data.notifyEnv || data.env || null);
  }, [adminKey, keyProp]);

  useEffect(() => {
    if (embedded && (keyProp || adminKey).trim()) {
      void load();
    }
  }, [embedded, keyProp, adminKey, load]);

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
              ? "Mobile and DTH sub-sections. Verify Pi, then Approve & Recharge once to Pay2All (idempotent). Check status while provider-pending; mark refunded after a failed recharge."
              : "Mobile and DTH sub-sections. Enter Transaction ID, upload a screenshot, then mark Successful or Failed. Same admin key as flight tickets (FLIGHT_TICKET_ADMIN_KEY)."}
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
            {listError && <p className="error-text">{listError}</p>}
            {notifyEnv && (
              <p className="pay-note mt-085">
                Notifications: email {notifyEnv.emailConfigured ? "configured" : "not configured"};
                WhatsApp {notifyEnv.whatsappConfigured ? "configured" : "not configured"}. Orders
                still appear here with a New badge when PENDING.
                {pay2allConfigured ? ` Pay2All: on (${pay2allMode || "LIVE"}).` : " Pay2All: off."}
              </p>
            )}
          </form>
        )}

        {embedded && (
          <>
            <h2>Recharge</h2>
            {listError && <p className="error-text">{listError}</p>}
            {notifyEnv && (
              <p className="pay-note">
                Notifications: email {notifyEnv.emailConfigured ? "configured" : "not configured"};
                WhatsApp {notifyEnv.whatsappConfigured ? "configured" : "not configured"}.
                {pay2allConfigured ? ` Pay2All: on (${pay2allMode || "LIVE"}).` : " Pay2All: off."}
              </p>
            )}
          </>
        )}

        <div
          className={`search-tabs${embedded ? " mt-1" : " mt-125"}`}
          role="tablist"
          aria-label="Recharge type"
        >
          <button
            type="button"
            role="tab"
            aria-selected={serviceFilter === "mobile"}
            onClick={() => setServiceFilter("mobile")}
          >
            Mobile Recharge ({mobileCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={serviceFilter === "dth"}
            onClick={() => setServiceFilter("dth")}
          >
            DTH Recharge ({dthCount})
          </button>
        </div>

        <div className="listing-grid mt-1">
          {visibleOrders.length === 0 ? (
            <p className="pay-note">
              No {serviceFilter === "dth" ? "DTH" : "mobile"} recharge orders yet.
            </p>
          ) : null}
          {visibleOrders.map((o) => {
            const d = draftFor(o.orderNo);
            const showRefundActions =
              o.status === "REFUND_PENDING" ||
              o.status === "FAILED" ||
              Boolean(o.refundPending);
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
                  <span>Type</span>
                  <span>{o.serviceType === "dth" ? "DTH" : "Mobile"}</span>
                </div>
                <div className="summary-row">
                  <span>{o.serviceType === "dth" ? "VC / Subscriber" : "Number"}</span>
                  <span>{o.mobile}</span>
                </div>
                <div className="summary-row">
                  <span>Company</span>
                  <span>{o.company}</span>
                </div>
                {o.serviceType === "dth" && o.customerMobile ? (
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
                <div className="summary-row summary-row-stack">
                  <span>Amount</span>
                  <TriplePrice inr={o.amountInr} className="triple-price triple-price--end" />
                </div>
                <div className="summary-row">
                  <span>Payment</span>
                  <span>{o.paymentMethod}</span>
                </div>
                {o.transactionId ? (
                  <div className="summary-row">
                    <span>Txn ID</span>
                    <span>{o.transactionId}</span>
                  </div>
                ) : null}
                {o.pay2allClientId ? (
                  <div className="summary-row">
                    <span>Pay2All ref</span>
                    <span>{o.pay2allClientId}</span>
                  </div>
                ) : null}
                {o.pay2allLastMessage ? (
                  <p className="pay-note mt-055">{o.pay2allLastMessage}</p>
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
                    {d.error && <p className="error-text">{d.error}</p>}
                    {d.status && <p className="pay-note">{d.status}</p>}
                    <div className="btn-row">
                      {pay2allConfigured ? (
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
                          Approve &amp; Recharge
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
                    {d.error && <p className="error-text">{d.error}</p>}
                    {d.status && <p className="pay-note">{d.status}</p>}
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn btn-sea"
                        disabled={d.busy}
                        onClick={() => void postComplete(o.orderNo, { action: "check-status" })}
                      >
                        Check Pay2All status
                      </button>
                    </div>
                  </div>
                ) : showRefundActions && o.status !== "REFUNDED" && o.status !== "SUCCESSFUL" ? (
                  <div className="mt-1">
                    {d.error && <p className="error-text">{d.error}</p>}
                    {d.status && <p className="pay-note">{d.status}</p>}
                    <div className="btn-row">
                      {pay2allConfigured && o.pay2allClientId && o.status !== "REFUNDED" ? (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={d.busy}
                          onClick={() => void postComplete(o.orderNo, { action: "check-status" })}
                        >
                          Re-check Pay2All status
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
