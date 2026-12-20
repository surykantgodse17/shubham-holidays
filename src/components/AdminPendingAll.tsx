import { TriplePrice } from "./TriplePrice";
import {
  ADMIN_SECTIONS,
  adminSectionLabel,
  type AdminSection,
  type PendingItem,
} from "../lib/adminPending";

type Props = {
  items: PendingItem[];
  counts: Record<AdminSection, number | null>;
  errors: Partial<Record<AdminSection, string>>;
  loading: boolean;
  onOpenSection: (section: AdminSection) => void;
};

function formatWhen(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function byNewest(a: PendingItem, b: PendingItem) {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

/**
 * Read-only combined pending list for the admin hub.
 * Opening a section is navigation only — no confirm, book, or email.
 */
export function AdminPendingAll({ items, counts, errors, loading, onOpenSection }: Props) {
  return (
    <div>
      <h2>Pending orders</h2>
      <p className="pay-note">
        Flights, hotels, buses, and recharge that are still pending. Open a section to work an
        order.
      </p>
      {loading ? <p className="pay-note mt-085">Loading pending orders…</p> : null}

      {ADMIN_SECTIONS.map((section) => {
        const label = adminSectionLabel(section);
        const rows = items.filter((item) => item.section === section).sort(byNewest);
        const err = errors[section] || "";
        return (
          <section key={section} className="mt-125" aria-labelledby={`pending-${section}`}>
            <div className="admin-pending-head">
              <h3 id={`pending-${section}`}>
                {label} ({err ? "—" : (counts[section] ?? rows.length)})
              </h3>
              <button
                type="button"
                className="admin-pending-open"
                onClick={() => onOpenSection(section)}
              >
                Open {label} pending
              </button>
            </div>
            {err ? <p className="error-text mt-055">{err}</p> : null}
            {!err && rows.length === 0 ? (
              <p className="pay-note mt-055">No pending {label.toLowerCase()} orders.</p>
            ) : null}
            {rows.length > 0 ? (
              <div className="listing-grid mt-085">
                {rows.map((row) => {
                  const idText = row.section === "recharge" ? `Order No. ${row.id}` : row.id || "—";
                  return (
                    <article
                      key={`${row.section}-${row.id}-${row.createdAt}`}
                      className="panel"
                    >
                      <div className="summary-row">
                        <span>{idText}</span>
                        <span className="badge badge-amber">{row.status}</span>
                      </div>
                      <div className="summary-row">
                        <span>When</span>
                        <span>{formatWhen(row.createdAt)}</span>
                      </div>
                      <div className="summary-row">
                        <span>Type</span>
                        <span>{label}</span>
                      </div>
                      <div className="summary-row">
                        <span>Order</span>
                        <span>{row.title || "—"}</span>
                      </div>
                      {row.detail ? (
                        <div className="summary-row">
                          <span>Details</span>
                          <span>{row.detail}</span>
                        </div>
                      ) : null}
                      <div className="summary-row summary-row-stack">
                        <span>Amount</span>
                        <TriplePrice inr={row.amountInr} className="triple-price triple-price--end" />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
