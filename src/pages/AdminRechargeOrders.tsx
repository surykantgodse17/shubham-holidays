import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import { PiGcvPrice } from "../components/PiGcvPrice";

type ServiceFilter = "mobile" | "dth";

type AdminOrder = {
  orderNo: number;
  mobile: string;
  company: string;
  serviceType?: string;
  customerMobile?: string;
  amountInr: number;
  paymentMethod: string;
  status: string;
  transactionId: string;
  isNew: boolean;
  hasScreenshot: boolean;
  createdAt: string;
  completedAt?: string | null;
  notifyEmailSent?: boolean;
  notifyWhatsappSent?: boolean;
  notifyError?: string;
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

/**
 * Admin: process PENDING recharge orders.
 * Auth: X-Admin-Key = FLIGHT_TICKET_ADMIN_KEY (same as flight tickets).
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
  const [notifyEnv, setNotifyEnv] = useState<{
    emailConfigured?: boolean;
    whatsappConfigured?: boolean;
  } | null>(null);
  const [listError, setListError] = useState("");
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>("mobile");

  const byService = useMemo(
    () => orders.filter((o) => orderServiceType(o) === serviceFilter),
    [orders, serviceFilter],
  );
  const mobileCount = useMemo(
    () => orders.filter((o) => orderServiceType(o) === "mobile").length,
    [orders],
  );
  const dthCount = useMemo(
    () => orders.filter((o) => orderServiceType(o) === "dth").length,
    [orders],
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
      notifyEnv?: { emailConfigured?: boolean; whatsappConfigured?: boolean };
      env?: { emailConfigured?: boolean; whatsappConfigured?: boolean };
    };
    if (!res.ok || !data.ok) {
      setListError(data.error || "Could not load orders.");
      return;
    }
    setOrders(data.orders || []);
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

  async function complete(orderNo: number, status: "SUCCESSFUL" | "FAILED") {
    const d = draftFor(orderNo);
    const key = (keyProp || adminKey).trim();
    patchDraft(orderNo, { busy: true, error: "", status: "" });
    try {
      await ensureCsrfToken();
      const body: Record<string, unknown> = {
        orderNo,
        status,
        transactionId: d.transactionId.trim(),
      };
      if (d.file) {
        body.screenshotBase64 = await fileToBase64(d.file);
        body.screenshotFilename = d.file.name;
        body.screenshotContentType = d.file.type || "image/jpeg";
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
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Update failed.");
      }
      patchDraft(orderNo, {
        busy: false,
        status: `Marked ${status}.`,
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
          <h1>Recharge orders</h1>
          <p>
            Enter Transaction ID, upload a screenshot, then mark Successful or Failed. Manual
            status only — does not call Pay2All /v1/recharge or debit a wallet. Uses the same
            admin key as flight tickets (FLIGHT_TICKET_ADMIN_KEY).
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
              </p>
            )}
          </form>
        )}

        {embedded && (
          <>
            <h2>Recharge orders</h2>
            {listError && <p className="error-text">{listError}</p>}
            {notifyEnv && (
              <p className="pay-note">
                Notifications: email {notifyEnv.emailConfigured ? "configured" : "not configured"};
                WhatsApp {notifyEnv.whatsappConfigured ? "configured" : "not configured"}.
              </p>
            )}
          </>
        )}

        <div className="search-tabs mt-125" role="tablist" aria-label="Recharge service">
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

        <div className={`listing-grid${embedded ? " mt-1" : " mt-125"}`}>
          {byService.length === 0 ? (
            <p className="pay-note">
              No {serviceFilter === "dth" ? "DTH" : "mobile"} recharge orders yet.
            </p>
          ) : null}
          {byService.map((o) => {
            const d = draftFor(o.orderNo);
            const isDth = orderServiceType(o) === "dth";
            return (
              <article key={o.orderNo} className="panel">
                <div className="summary-row">
                  <span>Order No. {o.orderNo}</span>
                  <span>
                    {o.isNew && o.status === "PENDING" ? (
                      <span className="badge badge-amber">New</span>
                    ) : null}{" "}
                    <span className={`badge ${o.status === "PENDING" ? "badge-amber" : "badge"}`}>
                      {o.status}
                    </span>
                  </span>
                </div>
                <div className="summary-row">
                  <span>Type</span>
                  <span>{isDth ? "DTH" : "Mobile"}</span>
                </div>
                <div className="summary-row">
                  <span>{isDth ? "VC / Subscriber" : "Number"}</span>
                  <span>{o.mobile}</span>
                </div>
                {isDth && o.customerMobile ? (
                  <div className="summary-row">
                    <span>Customer mobile</span>
                    <span>{o.customerMobile}</span>
                  </div>
                ) : null}
                <div className="summary-row">
                  <span>Company</span>
                  <span>{o.company}</span>
                </div>
                <div className="summary-row summary-row-stack">
                  <span>Amount</span>
                  <PiGcvPrice inr={o.amountInr} className="pi-gcv-price pi-gcv-price--end" />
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

                {o.status === "PENDING" ? (
                  <div className="form-grid mt-1">
                    <div className="field full">
                      <label htmlFor={`txn-${o.orderNo}`}>Transaction ID</label>
                      <input
                        id={`txn-${o.orderNo}`}
                        value={d.transactionId}
                        onChange={(e) => patchDraft(o.orderNo, { transactionId: e.target.value })}
                        placeholder="Operator / txn id"
                      />
                    </div>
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
                      <button
                        type="button"
                        className="btn btn-sea"
                        disabled={d.busy}
                        onClick={() => complete(o.orderNo, "SUCCESSFUL")}
                      >
                        Mark As Successful
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={d.busy}
                        onClick={() => complete(o.orderNo, "FAILED")}
                      >
                        Mark As Failed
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
