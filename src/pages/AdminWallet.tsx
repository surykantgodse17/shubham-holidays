import { useCallback, useEffect, useState } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";
import { hideProviderBrand } from "../lib/hideProviderBrand";

type StatusTotals = Record<string, { count: number; amountInr: number }>;

type WalletPayload = {
  ok?: boolean;
  error?: string;
  pay2allConfigured?: boolean;
  pay2allMode?: string;
  balance?: {
    ok?: boolean;
    available?: boolean;
    message?: string;
    organization?: string;
    balance?: number | null;
    currency?: string;
  };
  commission?: {
    available?: boolean;
    message?: string;
    amountInr?: number | null;
  };
  totals?: {
    all?: { count: number; amountInr: number };
    byStatus?: StatusTotals;
    byService?: {
      mobile?: StatusTotals;
      dth?: StatusTotals;
    };
  };
  historySource?: string;
  historyNote?: string;
  history?: Array<{
    orderNo: number;
    serviceType: string;
    company: string;
    account: string;
    amountInr: number;
    status: string;
    paymentMethod: string;
    pay2allClientId: string;
    pay2allTxnId: string;
    pay2allSubmittedAt?: string | null;
    createdAt?: string;
    completedAt?: string | null;
    debitRecorded?: boolean;
  }>;
};

type Props = {
  adminKey: string;
  embedded?: boolean;
  /** Hub poll / Refresh counts bumps this so wallet totals reload. */
  refreshToken?: number;
};

function formatInr(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "—";
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function StatusTable({ title, data }: { title: string; data?: StatusTotals }) {
  const entries = Object.entries(data || {}).sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) {
    return (
      <div className="panel">
        <h3>{title}</h3>
        <p className="pay-note">No orders yet.</p>
      </div>
    );
  }
  return (
    <div className="panel">
      <h3>{title}</h3>
      <div className="listing-grid mt-1">
        {entries.map(([status, row]) => (
          <div key={status} className="summary-row">
            <span>{status}</span>
            <span>
              {row.count} · {formatInr(row.amountInr)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Admin Wallet — Pay2All balance + local recharge totals / ledger.
 * Requires X-Admin-Key (same as other admin tabs).
 */
export function AdminWallet({ adminKey, embedded = false, refreshToken = 0 }: Props) {
  const [data, setData] = useState<WalletPayload | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (quiet = false) => {
    const key = adminKey.trim();
    if (!key) {
      setError("Admin key required.");
      return;
    }
    if (!quiet) setBusy(true);
    setError("");
    try {
      await ensureCsrfToken();
      const res = await fetch("/api/recharge-orders?admin=1&purpose=wallet", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "X-Admin-Key": key,
          ...browserSessionHeaders(),
        },
      });
      const json = (await res.json()) as WalletPayload;
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Could not load wallet.");
      }
      setData(json);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "Could not load wallet.");
    } finally {
      if (!quiet) setBusy(false);
    }
  }, [adminKey]);

  useEffect(() => {
    if (adminKey.trim()) void load(refreshToken > 0);
  }, [adminKey, load, refreshToken]);

  return (
    <div className={embedded ? undefined : "page"}>
      {!embedded && (
        <div className="shell page-hero">
          <span className="eyebrow">Admin</span>
          <h1>Wallet</h1>
          <p>Provider balance and recharge totals. Admin key required — never shown to customers.</p>
        </div>
      )}

      <div className={embedded ? undefined : "shell"}>
        {embedded && (
          <>
            <h2>Wallet</h2>
            <p className="pay-note">
              Provider e-wallet balance (live API) and totals from our recharge orders. Balance is
              never exposed on customer pages.
            </p>
          </>
        )}

        <div className="btn-row mt-1">
          <button type="button" className="btn btn-sea" disabled={busy || !adminKey.trim()} onClick={() => void load()}>
            {busy ? "Loading…" : "Refresh wallet"}
          </button>
        </div>
        {error ? <p className="error-text">{hideProviderBrand(error, "Wallet unavailable.")}</p> : null}

        {data ? (
          <div className="mt-125" style={{ display: "grid", gap: "1rem" }}>
            <div className="panel">
              <h3>Provider balance</h3>
              <p className="pay-note">
                Mode: {data.pay2allConfigured ? data.pay2allMode || "LIVE" : "off"}.{" "}
                {hideProviderBrand(data.balance?.message)}
              </p>
              {data.balance?.organization ? (
                <div className="summary-row">
                  <span>Organization</span>
                  <span>{hideProviderBrand(data.balance.organization, "Provider")}</span>
                </div>
              ) : null}
              <div className="summary-row">
                <span>Balance</span>
                <span>
                  {data.balance?.available
                    ? `${formatInr(data.balance.balance)} ${data.balance.currency || "INR"}`
                    : "—"}
                </span>
              </div>
            </div>

            <div className="panel">
              <h3>Commission</h3>
              <p className="pay-note">{hideProviderBrand(data.commission?.message, "Not available.")}</p>
              <div className="summary-row">
                <span>Amount</span>
                <span>{formatInr(data.commission?.amountInr ?? null)}</span>
              </div>
            </div>

            <div className="panel">
              <h3>Total recharges (our orders)</h3>
              <div className="summary-row">
                <span>All</span>
                <span>
                  {data.totals?.all?.count ?? 0} · {formatInr(data.totals?.all?.amountInr)}
                </span>
              </div>
            </div>

            <StatusTable title="By status" data={data.totals?.byStatus} />
            <StatusTable title="Mobile by status" data={data.totals?.byService?.mobile} />
            <StatusTable title="DTH by status" data={data.totals?.byService?.dth} />

            <div className="panel">
              <h3>Wallet history / ledger</h3>
              <p className="pay-note">{hideProviderBrand(data.historyNote)}</p>
              <p className="pay-note">Source: {data.historySource || "local"}.</p>
              {(data.history || []).length === 0 ? (
                <p className="pay-note mt-1">No recharge ledger rows yet.</p>
              ) : (
                <div className="listing-grid mt-1">
                  {(data.history || []).map((row) => (
                    <article key={row.orderNo} className="panel">
                      <div className="summary-row">
                        <span>
                          #{row.orderNo} · {row.serviceType === "dth" ? "DTH" : "Mobile"}
                        </span>
                        <span className="badge">{row.status}</span>
                      </div>
                      <div className="summary-row">
                        <span>{row.company}</span>
                        <span>{formatInr(row.amountInr)}</span>
                      </div>
                      <div className="summary-row">
                        <span>Account</span>
                        <span>{row.account}</span>
                      </div>
                      <div className="summary-row">
                        <span>Provider</span>
                        <span>
                          {row.debitRecorded
                            ? row.pay2allTxnId || row.pay2allClientId || "submitted"
                            : "not submitted"}
                        </span>
                      </div>
                      <div className="summary-row">
                        <span>When</span>
                        <span>
                          {row.pay2allSubmittedAt || row.completedAt || row.createdAt
                            ? new Date(
                                String(row.pay2allSubmittedAt || row.completedAt || row.createdAt),
                              ).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
