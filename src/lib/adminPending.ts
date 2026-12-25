import { isFinanceBillCategory } from "../data/billCategories";
import { browserSessionHeaders, ensureCsrfToken } from "./csrf";

/** Admin sections that have a pending queue. Wallet is not one of them. */
export const ADMIN_SECTIONS = ["flights", "hotels", "buses", "recharge", "bill", "finance"] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export type PendingItem = {
  section: AdminSection;
  id: string;
  title: string;
  detail: string;
  amountInr: number;
  status: string;
  createdAt: string;
};

export type AdminPendingSnapshot = {
  counts: Record<AdminSection, number | null>;
  errors: Partial<Record<AdminSection, string>>;
  items: PendingItem[];
  /** Recharge orders across mobile, DTH, and FASTag. */
  rechargeAll: number | null;
};

/** Full-table All / Pending / Success / Failed totals from the admin list APIs. */
export type AdminStatusCounts = {
  all: number;
  pending: number;
  success: number;
  failed: number;
};

export function readAdminStatusCounts(value: unknown): AdminStatusCounts | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const all = Number(row.all);
  const pending = Number(row.pending);
  const success = Number(row.success);
  const failed = Number(row.failed);
  if (![all, pending, success, failed].every((n) => Number.isFinite(n) && n >= 0)) return null;
  return { all, pending, success, failed };
}

/** Prefer the API pending total so a capped list cannot freeze the hub badge. */
export function pendingCountFromAdminPayload(
  data: Record<string, unknown>,
  fallback: number,
): number {
  const counts = readAdminStatusCounts(data.counts);
  return counts ? counts.pending : fallback;
}

/**
 * Tab labels use the full-table totals when the list is truncated.
 * Otherwise count the loaded rows so an optimistic Approve updates immediately.
 */
export function displayAdminStatusCounts(
  server: AdminStatusCounts | null,
  loadedRows: number,
  computed: AdminStatusCounts,
): AdminStatusCounts {
  if (server && server.all > loadedRows) return server;
  return computed;
}

/**
 * Same pending rule as the flight, hotel, and bus admin filters:
 * status is exactly "pending" (any letter case). Refund-pending stays in Failed.
 */
export function isTravelBookingPending(status: unknown): boolean {
  return String(status || "").toLowerCase() === "pending";
}

/**
 * Same pending rule as the recharge admin filter:
 * PENDING and PROVIDER_PENDING. Refund-pending stays in Failed.
 */
export function isRechargeOrderPending(status: unknown): boolean {
  const s = String(status || "").toUpperCase();
  return s === "PENDING" || s === "PROVIDER_PENDING";
}

/** Loan Repayment, Insurance, and Credit Card bills belong to Admin Finance. */
export function isFinanceAdminOrder(row: {
  serviceType?: unknown;
  bbpsCategory?: unknown;
}): boolean {
  const serviceType = String(row.serviceType || "")
    .trim()
    .toLowerCase();
  return serviceType === "bill" && isFinanceBillCategory(String(row.bbpsCategory || ""));
}

/** Utility bills belong to the Admin Bill Payment tab, not Recharge or Finance. */
export function isUtilityBillAdminOrder(row: {
  serviceType?: unknown;
  bbpsCategory?: unknown;
}): boolean {
  const serviceType = String(row.serviceType || "")
    .trim()
    .toLowerCase();
  return serviceType === "bill" && !isFinanceAdminOrder(row);
}

export function adminSectionLabel(section: AdminSection): string {
  if (section === "flights") return "Flights";
  if (section === "hotels") return "Hotels";
  if (section === "buses") return "Buses";
  if (section === "bill") return "Bill Payment";
  if (section === "finance") return "Finance";
  return "Recharge";
}

function emptyCounts(): Record<AdminSection, number | null> {
  return { flights: null, hotels: null, buses: null, recharge: null, bill: null, finance: null };
}

function asRecords(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is Record<string, unknown> => Boolean(row) && typeof row === "object",
  );
}

function rechargeServiceLabel(serviceType: string, bbpsCategory = ""): string {
  const s = serviceType.toLowerCase();
  if (s === "dth") return "DTH";
  if (s === "bill") {
    const category = bbpsCategory.trim().toLowerCase();
    if (category === "loan-repayment") return "Loan Repayment";
    if (category === "insurance") return "Insurance";
    if (category === "credit-card") return "Credit Card";
    return "Bill";
  }
  if (s === "fastag") return "FASTag";
  return "Mobile";
}

function travelPendingItems(
  section: "flights" | "hotels" | "buses",
  rows: Record<string, unknown>[],
): PendingItem[] {
  const items: PendingItem[] = [];
  for (const row of rows) {
    if (!isTravelBookingPending(row.status)) continue;
    const guest = String(row.guestName || "").trim();
    const subtitle = String(row.subtitle || "").trim();
    const title = String(row.title || "").trim();
    items.push({
      section,
      id: String(row.bookingId || "").trim(),
      title: title || adminSectionLabel(section),
      detail: [guest, subtitle].filter(Boolean).join(" · "),
      amountInr: Number(row.amountInr) || 0,
      status: "PENDING",
      createdAt: String(row.createdAt || ""),
    });
  }
  return items;
}

function orderBelongsToSection(
  section: "recharge" | "bill" | "finance",
  row: Record<string, unknown>,
): boolean {
  if (section === "finance") return isFinanceAdminOrder(row);
  if (section === "bill") return isUtilityBillAdminOrder(row);
  return !isFinanceAdminOrder(row) && !isUtilityBillAdminOrder(row);
}

function orderPendingItems(
  section: "recharge" | "bill" | "finance",
  rows: Record<string, unknown>[],
): PendingItem[] {
  const items: PendingItem[] = [];
  for (const row of rows) {
    if (!isRechargeOrderPending(row.status)) continue;
    if (!orderBelongsToSection(section, row)) continue;
    const raw = String(row.status || "").trim().toUpperCase();
    const company = String(row.company || "").trim();
    const service = rechargeServiceLabel(
      String(row.serviceType || "mobile"),
      String(row.bbpsCategory || ""),
    );
    items.push({
      section,
      id: String(row.orderNo ?? "").trim(),
      title: company ? `${service} · ${company}` : service,
      detail: String(row.mobile || "").trim(),
      amountInr: Number(row.amountInr) || 0,
      status: raw === "PROVIDER_PENDING" ? "PROVIDER PENDING" : "PENDING",
      createdAt: String(row.createdAt || ""),
    });
  }
  return items;
}

function countFromSplitPayload(
  data: Record<string, unknown>,
  key: "opsRechargeCounts" | "billCounts" | "financeCounts",
  fallback: number,
): number {
  const counts = readAdminStatusCounts(data[key]);
  return counts ? counts.pending : fallback;
}

const SECTION_URL: Record<AdminSection, string> = {
  flights: "/api/flight-orders/lookup?admin=1&kind=flight",
  hotels: "/api/flight-orders/lookup?admin=1&kind=hotel",
  buses: "/api/flight-orders/lookup?admin=1&kind=bus",
  recharge: "/api/recharge-orders?admin=1",
  bill: "/api/recharge-orders?admin=1",
  finance: "/api/recharge-orders?admin=1",
};

async function fetchAdminJson(
  url: string,
  headers: Record<string, string>,
): Promise<{ ok: boolean; data: Record<string, unknown>; error: string }> {
  const res = await fetch(url, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers,
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  if (!res.ok || data.ok === false) {
    const msg = String(data.error || "").trim();
    return {
      ok: false,
      data,
      error: msg ? msg.slice(0, 240) : "Could not load pending orders.",
    };
  }
  return { ok: true, data, error: "" };
}

/**
 * Read pending rows from the existing admin list endpoints.
 * Does not create orders, confirm payments, or send mail.
 */
export async function loadAdminPending(adminKey: string): Promise<AdminPendingSnapshot> {
  const counts = emptyCounts();
  const errors: Partial<Record<AdminSection, string>> = {};
  const items: PendingItem[] = [];
  let rechargeAll: number | null = null;
  const key = adminKey.trim();
  if (!key) {
    for (const section of ADMIN_SECTIONS) errors[section] = "Enter the admin key.";
    return { counts, errors, items, rechargeAll };
  }

  await ensureCsrfToken();
  const headers = {
    Accept: "application/json",
    "X-Admin-Key": key,
    ...browserSessionHeaders(),
  };

  const travelSections = ["flights", "hotels", "buses"] as const;
  await Promise.all([
    ...travelSections.map(async (section) => {
      try {
        const result = await fetchAdminJson(SECTION_URL[section], headers);
        if (!result.ok) {
          errors[section] = result.error;
          return;
        }
        const pending = travelPendingItems(section, asRecords(result.data.bookings));
        counts[section] = pendingCountFromAdminPayload(result.data, pending.length);
        items.push(...pending);
      } catch {
        errors[section] = "Could not load pending orders.";
      }
    }),
    (async () => {
      try {
        const result = await fetchAdminJson(SECTION_URL.recharge, headers);
        if (!result.ok) {
          errors.recharge = result.error;
          errors.bill = result.error;
          errors.finance = result.error;
          return;
        }
        const rows = asRecords(result.data.orders);
        const rechargePending = orderPendingItems("recharge", rows);
        const billPending = orderPendingItems("bill", rows);
        const financePending = orderPendingItems("finance", rows);
        counts.recharge = countFromSplitPayload(
          result.data,
          "opsRechargeCounts",
          rechargePending.length,
        );
        counts.bill = countFromSplitPayload(result.data, "billCounts", billPending.length);
        counts.finance = countFromSplitPayload(
          result.data,
          "financeCounts",
          financePending.length,
        );
        const opsCounts = readAdminStatusCounts(result.data.opsRechargeCounts);
        const rechargeRows = rows.filter((row) => orderBelongsToSection("recharge", row));
        rechargeAll =
          opsCounts && opsCounts.all > rechargeRows.length ? opsCounts.all : rechargeRows.length;
        items.push(...rechargePending, ...billPending, ...financePending);
      } catch {
        errors.recharge = "Could not load pending orders.";
        errors.bill = "Could not load pending orders.";
        errors.finance = "Could not load pending orders.";
      }
    })(),
  ]);

  return { counts, errors, items, rechargeAll };
}
