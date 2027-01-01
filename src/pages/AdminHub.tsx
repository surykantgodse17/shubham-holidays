import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ADMIN_SECTIONS,
  adminSectionLabel,
  loadAdminPending,
  type AdminPendingSnapshot,
  type AdminSection,
} from "../lib/adminPending";
import { AdminBusOrders } from "./AdminBusOrders";
import { AdminFlightOrders } from "./AdminFlightOrders";
import { AdminHotelOrders } from "./AdminHotelOrders";
import { AdminRechargeOrders } from "./AdminRechargeOrders";
import { AdminWallet } from "./AdminWallet";
import { hideProviderBrand } from "../lib/hideProviderBrand";

type Tab = "flights" | "hotels" | "buses" | "recharge" | "bill" | "finance" | "wallet";
type StatusFilter = "all" | "pending" | "success" | "failed";
type ServiceScope = "all" | "mobile" | "dth" | "fastag";
type FinanceScope = "all" | "loan-repayment" | "insurance" | "credit-card" | "education-fees";
type TravelSection = "flights" | "hotels" | "buses";

/** Keep Operations counts in sync while the admin stays on this screen. */
const ADMIN_REFRESH_MS = 15000;

function mergePendingSnapshot(
  prev: AdminPendingSnapshot,
  next: AdminPendingSnapshot,
): AdminPendingSnapshot {
  const counts = { ...next.counts };
  const errors = { ...next.errors };
  let items = next.items;
  for (const section of ADMIN_SECTIONS) {
    if (!errors[section] || prev.counts[section] === null) continue;
    counts[section] = prev.counts[section];
    delete errors[section];
    items = [
      ...items.filter((item) => item.section !== section),
      ...prev.items.filter((item) => item.section === section),
    ];
  }
  const rechargeAll =
    next.errors.recharge && prev.rechargeAll !== null ? prev.rechargeAll : next.rechargeAll;
  return { counts, errors, items, rechargeAll };
}

const TABS: { id: Tab; label: string }[] = [
  { id: "flights", label: "Flights" },
  { id: "hotels", label: "Hotels" },
  { id: "buses", label: "Buses" },
  { id: "recharge", label: "Recharge" },
  { id: "bill", label: "Bill Payment" },
  { id: "finance", label: "Finance" },
  { id: "wallet", label: "Wallet" },
];

function emptySnapshot(): AdminPendingSnapshot {
  return {
    counts: { flights: null, hotels: null, buses: null, recharge: null, bill: null, finance: null },
    errors: {},
    items: [],
    rechargeAll: null,
  };
}

function PendingBell() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" strokeLinejoin="round" />
      <path d="M10 20a2 2 0 0 0 4 0" strokeLinecap="round" />
    </svg>
  );
}

function countText(count: number | null, error?: string) {
  if (error) return "—";
  if (count === null) return "…";
  return String(count);
}

function PendingIconButton({
  label,
  count,
  error,
  pressed,
  mini,
  pendingId,
  onClick,
}: {
  label: string;
  count: number | null;
  error?: string;
  pressed: boolean;
  mini?: boolean;
  pendingId: string;
  onClick: () => void;
}) {
  const text = countText(count, error);
  const hot = !error && typeof count === "number" && count > 0;
  const zero = !error && count === 0;
  const showBang = hot;
  const shownError = error ? hideProviderBrand(error, "unavailable") : "";
  const name = error
    ? `${label} pending count unavailable. ${shownError}`
    : count === null
      ? `${label} pending count is loading`
      : mini
        ? `${label} pending, ${count}. Open ${label} pending list.`
        : `All pending orders, ${text}. Open the combined pending list.`;
  return (
    <button
      type="button"
      className={[
        "admin-pending-icon",
        mini ? "admin-pending-icon--mini" : "admin-pending-icon--all",
        pressed ? "is-on" : "",
        hot ? "has-count" : "",
        zero ? "is-zero" : "",
        error ? "is-error" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-pressed={pressed}
      aria-label={name}
      title={shownError || undefined}
      data-admin-pending={pendingId}
      data-pending-count={error ? "" : count === null ? "" : String(count)}
      onClick={onClick}
    >
      <PendingBell />
      {showBang ? (
        <span className="admin-pending-bang" aria-hidden="true">
          !
        </span>
      ) : null}
      {mini ? null : <span className="admin-pending-icon-label">Pending</span>}
      <span className="admin-pending-count">{text}</span>
    </button>
  );
}

/**
 * Combined admin: one key for Flights / Hotels / Buses / Recharge / Bill Payment / Finance / Wallet.
 * Pending icons use the same list endpoints and pending statuses as each section.
 */
export function AdminHub() {
  const [adminKey, setAdminKey] = useState(() => {
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [unlocked, setUnlocked] = useState(() => Boolean(adminKey.trim()));
  const [tab, setTab] = useState<Tab>("flights");
  const [travelStatus, setTravelStatus] = useState<Record<TravelSection, StatusFilter>>({
    flights: "all",
    hotels: "all",
    buses: "all",
  });
  const [rechargeStatus, setRechargeStatus] = useState<StatusFilter>("all");
  const [rechargeService, setRechargeService] = useState<ServiceScope>("mobile");
  const [billStatus, setBillStatus] = useState<StatusFilter>("all");
  const [financeStatus, setFinanceStatus] = useState<StatusFilter>("all");
  const [financeService, setFinanceService] = useState<FinanceScope>("loan-repayment");
  const [snapshot, setSnapshot] = useState<AdminPendingSnapshot>(emptySnapshot);
  const [loading, setLoading] = useState(() => Boolean(adminKey.trim()));
  const [reloadToken, setReloadToken] = useState(0);

  const key = useMemo(() => adminKey.trim(), [adminKey]);

  function onUnlock(e: FormEvent) {
    e.preventDefault();
    if (!key) return;
    try {
      sessionStorage.setItem("sh_flight_admin_key", key);
    } catch {
      /* ignore */
    }
    setLoading(true);
    setUnlocked(true);
  }

  useEffect(() => {
    if (!unlocked || !key) return;
    let cancel = false;
    loadAdminPending(key)
      .then((next) => {
        if (!cancel) setSnapshot((prev) => mergePendingSnapshot(prev, next));
      })
      .catch(() => {
        if (cancel) return;
        setSnapshot({
          counts: {
            flights: null,
            hotels: null,
            buses: null,
            recharge: null,
            bill: null,
            finance: null,
          },
          errors: {
            flights: "Could not load pending orders.",
            hotels: "Could not load pending orders.",
            buses: "Could not load pending orders.",
            recharge: "Could not load pending orders.",
            bill: "Could not load pending orders.",
            finance: "Could not load pending orders.",
          },
          items: [],
          rechargeAll: null,
        });
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [unlocked, key, reloadToken]);

  useEffect(() => {
    if (!unlocked || !key) return;
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      setReloadToken((n) => n + 1);
    };
    const timer = window.setInterval(refresh, ADMIN_REFRESH_MS);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [unlocked, key]);

  const reportCount = useCallback((section: AdminSection, count: number) => {
    setSnapshot((prev) => {
      if (prev.counts[section] === count && !prev.errors[section]) return prev;
      const errors = { ...prev.errors };
      delete errors[section];
      return { ...prev, counts: { ...prev.counts, [section]: count }, errors };
    });
  }, []);

  const onFlightCount = useCallback((n: number) => reportCount("flights", n), [reportCount]);
  const onHotelCount = useCallback((n: number) => reportCount("hotels", n), [reportCount]);
  const onBusCount = useCallback((n: number) => reportCount("buses", n), [reportCount]);
  const onRechargeCount = useCallback((n: number) => reportCount("recharge", n), [reportCount]);
  const onBillCount = useCallback((n: number) => reportCount("bill", n), [reportCount]);
  const onFinanceCount = useCallback((n: number) => reportCount("finance", n), [reportCount]);

  function openSection(next: Tab) {
    setTab(next);
    if (next === "flights" || next === "hotels" || next === "buses") {
      setTravelStatus((prev) => ({ ...prev, [next]: "all" }));
    }
    if (next === "recharge") {
      setRechargeStatus("all");
      setRechargeService("mobile");
    }
    if (next === "bill") {
      setBillStatus("all");
    }
    if (next === "finance") {
      setFinanceStatus("all");
      setFinanceService("loan-repayment");
    }
  }

  function openAllRechargeServices() {
    setTab("recharge");
    setRechargeStatus("all");
    setRechargeService("all");
  }

  function openSectionPending(section: AdminSection) {
    setTab(section);
    if (section === "recharge") {
      setRechargeStatus("pending");
      setRechargeService("all");
      return;
    }
    if (section === "bill") {
      setBillStatus("pending");
      return;
    }
    if (section === "finance") {
      setFinanceStatus("pending");
      setFinanceService("all");
      return;
    }
    setTravelStatus((prev) => ({ ...prev, [section]: "pending" }));
  }

  function sectionPendingOpen(section: AdminSection) {
    if (tab !== section) return false;
    if (section === "recharge") {
      return rechargeStatus === "pending" && rechargeService === "all";
    }
    if (section === "bill") {
      return billStatus === "pending";
    }
    if (section === "finance") {
      return financeStatus === "pending" && financeService === "all";
    }
    return travelStatus[section] === "pending";
  }

  const errorNote = ADMIN_SECTIONS.flatMap((section) => {
    const msg = snapshot.errors[section];
    return msg ? [`${adminSectionLabel(section)}: ${hideProviderBrand(msg, "unavailable")}`] : [];
  }).join(" ");

  return (
    <div className="page page-admin-ops">
      <div className="shell page-hero">
        <span className="eyebrow">Admin</span>
        <h1>Operations</h1>
        <p>
          One admin key for Flights, Hotels, Buses, Recharge, Bill Payment, Finance, and Wallet.
          Inside Recharge: Mobile, DTH, and FASTag. Bill Payment lists utility bills. Inside Finance:
          Loan Repayment, Insurance, Credit Card, and Education Fees. Wallet shows the provider balance (admin-only).
          Pending icons show how many orders are still waiting in each section.
        </p>
      </div>

      <div className="shell">
        <form className="panel" style={{ maxWidth: 520 }} onSubmit={onUnlock}>
          <div className="field full">
            <label htmlFor="hub-admin-key">Admin key</label>
            <input
              id="hub-admin-key"
              type="password"
              autoComplete="off"
              value={adminKey}
              onChange={(e) => {
                setAdminKey(e.target.value);
                setUnlocked(false);
              }}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary mt-115">
            {unlocked ? "Key saved — switch options below" : "Unlock admin"}
          </button>
          <p className="pay-note mt-085">
            Direct links still work:{" "}
            <Link to="/admin/flight-tickets">Flight tickets</Link>
            {" · "}
            <Link to="/admin/recharge-orders">Recharge orders</Link>
          </p>
        </form>

        {unlocked && key ? (
          <div className="mt-125 admin-ops-panel">
            <div className="admin-ops-bar" aria-busy={loading}>
              <Link to="/" className="btn btn-ghost admin-ops-home">
                Home
              </Link>
              <div className="admin-ops-count-pair">
                <button
                  type="button"
                  className={`admin-ops-all-services${
                    tab === "recharge" && rechargeService === "all" ? " is-on" : ""
                  }`}
                  aria-pressed={tab === "recharge" && rechargeService === "all"}
                  onClick={openAllRechargeServices}
                >
                  All services (
                  {snapshot.errors.recharge && snapshot.rechargeAll === null
                    ? "—"
                    : snapshot.rechargeAll === null
                      ? "…"
                      : snapshot.rechargeAll}
                  )
                </button>
              </div>
              <div className="admin-section-tabs" role="group" aria-label="Admin sections">
                {TABS.map((t) => {
                  const selected = tab === t.id;
                  const section = t.id === "wallet" ? null : t.id;
                  return (
                    <Fragment key={t.id}>
                    {t.id === "wallet" ? (
                      <span className="admin-ops-wallet-break" aria-hidden="true" />
                    ) : null}
                    <div
                      className={`admin-section-tab${selected ? " is-on" : ""}`}
                    >
                      <button
                        type="button"
                        className="admin-section-label"
                        aria-pressed={selected}
                        onClick={() => openSection(t.id)}
                      >
                        {t.label}
                      </button>
                      {section ? (
                        <PendingIconButton
                          mini
                          label={t.label}
                          pendingId={section}
                          count={snapshot.counts[section]}
                          error={snapshot.errors[section]}
                          pressed={sectionPendingOpen(section)}
                          onClick={() => openSectionPending(section)}
                        />
                      ) : null}
                    </div>
                    </Fragment>
                  );
                })}
              </div>
              <button
                type="button"
                className="btn btn-sea admin-ops-refresh"
                onClick={() => setReloadToken((n) => n + 1)}
              >
                Refresh counts
              </button>
            </div>
            {errorNote ? <p className="pay-note admin-pending-note">{errorNote}</p> : null}
            <p className="sr-only" aria-live="polite">
              {loading ? "Loading pending counts" : errorNote ? "Pending counts unavailable" : "Pending counts loaded"}
            </p>

            <div className="mt-125" role="region" aria-label={tab}>
              {tab === "flights" ? (
                <AdminFlightOrders
                  embedded
                  adminKey={key}
                  statusFilter={travelStatus.flights}
                  onStatusFilterChange={(next) =>
                    setTravelStatus((prev) => ({ ...prev, flights: next }))
                  }
                  onPendingCount={onFlightCount}
                  refreshToken={reloadToken}
                />
              ) : null}
              {tab === "hotels" ? (
                <AdminHotelOrders
                  embedded
                  adminKey={key}
                  statusFilter={travelStatus.hotels}
                  onStatusFilterChange={(next) =>
                    setTravelStatus((prev) => ({ ...prev, hotels: next }))
                  }
                  onPendingCount={onHotelCount}
                  refreshToken={reloadToken}
                />
              ) : null}
              {tab === "buses" ? (
                <AdminBusOrders
                  embedded
                  adminKey={key}
                  statusFilter={travelStatus.buses}
                  onStatusFilterChange={(next) =>
                    setTravelStatus((prev) => ({ ...prev, buses: next }))
                  }
                  onPendingCount={onBusCount}
                  refreshToken={reloadToken}
                />
              ) : null}
              {tab === "recharge" ? (
                <AdminRechargeOrders
                  embedded
                  adminKey={key}
                  statusFilter={rechargeStatus}
                  onStatusFilterChange={setRechargeStatus}
                  serviceScope={rechargeService}
                  onServiceScopeChange={(next) => {
                    if (next === "bill") return;
                    setRechargeService(next);
                  }}
                  onPendingCount={onRechargeCount}
                  refreshToken={reloadToken}
                  splitFinance
                  splitBills
                />
              ) : null}
              {tab === "bill" ? (
                <AdminRechargeOrders
                  embedded
                  adminKey={key}
                  panel="bill"
                  statusFilter={billStatus}
                  onStatusFilterChange={setBillStatus}
                  onPendingCount={onBillCount}
                  refreshToken={reloadToken}
                />
              ) : null}
              {tab === "finance" ? (
                <AdminRechargeOrders
                  embedded
                  adminKey={key}
                  panel="finance"
                  statusFilter={financeStatus}
                  onStatusFilterChange={setFinanceStatus}
                  financeScope={financeService}
                  onFinanceScopeChange={setFinanceService}
                  onPendingCount={onFinanceCount}
                  refreshToken={reloadToken}
                />
              ) : null}
              {tab === "wallet" ? (
                <AdminWallet embedded adminKey={key} refreshToken={reloadToken} />
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
