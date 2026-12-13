import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { AdminFlightOrders } from "./AdminFlightOrders";
import { AdminHotelOrders } from "./AdminHotelOrders";
import { AdminBusOrders } from "./AdminBusOrders";
import { AdminRechargeOrders } from "./AdminRechargeOrders";
import { AdminWallet } from "./AdminWallet";

type Tab = "flights" | "hotels" | "buses" | "recharge" | "wallet";

const TABS: { id: Tab; label: string }[] = [
  { id: "flights", label: "Flights" },
  { id: "hotels", label: "Hotels" },
  { id: "buses", label: "Buses" },
  { id: "recharge", label: "Recharge" },
  { id: "wallet", label: "Wallet" },
];

/**
 * Combined admin: one key for Flights / Hotels / Buses / Recharge / Wallet.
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

  const key = useMemo(() => adminKey.trim(), [adminKey]);

  function onUnlock(e: FormEvent) {
    e.preventDefault();
    if (!key) return;
    try {
      sessionStorage.setItem("sh_flight_admin_key", key);
    } catch {
      /* ignore */
    }
    setUnlocked(true);
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Admin</span>
        <h1>Operations</h1>
        <p>
          One admin key for Flights, Hotels, Buses, Recharge, and Wallet. Inside Recharge: Mobile,
          DTH, Bill Payment, and FASTag. Wallet shows Pay2All balance (admin-only).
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
          <div className="mt-125">
            <div className="search-tabs" role="tablist" aria-label="Admin sections">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="mt-125" role="tabpanel">
              {tab === "flights" ? <AdminFlightOrders embedded adminKey={key} /> : null}
              {tab === "hotels" ? <AdminHotelOrders embedded adminKey={key} /> : null}
              {tab === "buses" ? <AdminBusOrders embedded adminKey={key} /> : null}
              {tab === "recharge" ? <AdminRechargeOrders embedded adminKey={key} /> : null}
              {tab === "wallet" ? <AdminWallet embedded adminKey={key} /> : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
