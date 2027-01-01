import { browserSessionHeaders, ensureCsrfToken } from "./csrf";
import { hideProviderBrand } from "./hideProviderBrand";

export type BbpsMenuItem = {
  slug: string;
  label: string;
  available: boolean;
  liveSlug?: string;
  liveName?: string;
};

export type BbpsBiller = {
  billerId: string;
  billerName: string;
  place?: string;
};

export type BbpsParam = {
  paramName: string;
  dataType: string;
  optional: boolean;
  minLength: string;
  maxLength: string;
  regex?: string;
  values?: string[];
};

export type BbpsBillerDetails = {
  ok: boolean;
  billerId: string;
  billerName: string;
  fetchRequirement: string;
  params: BbpsParam[];
  paymentBy: string;
  walletAllowed: boolean;
  error?: string;
};

export type BbpsFetchResult = {
  ok: boolean;
  amount: number | null;
  amountInr: number | null;
  referenceId: string;
  customerName: string;
  billNumber: string;
  dueDate: string;
  billDate: string;
  billPeriod: string;
  additionalInfo: { name: string; value: string }[];
  error?: string;
  message?: string;
};

async function bbpsGet(qs: string) {
  await ensureCsrfToken();
  const res = await fetch(`/api/recharge-orders?${qs}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...browserSessionHeaders(),
    },
  });
  return { res, data: await res.json() };
}

export async function fetchBbpsMenu(): Promise<{
  ok: boolean;
  blocked: boolean;
  categories: BbpsMenuItem[];
  fastag: BbpsMenuItem | null;
  error?: string;
}> {
  try {
    const { data } = await bbpsGet("purpose=bbps-menu");
    const ok = Boolean(data?.ok);
    const blocked = Boolean(data?.blocked) || !ok;
    return {
      ok,
      blocked,
      categories: Array.isArray(data?.categories)
        ? data.categories.map((item: BbpsMenuItem) => ({
            ...item,
            label: hideProviderBrand(item.label, item.slug),
            liveName: item.liveName ? hideProviderBrand(item.liveName, item.slug) : item.liveName,
          }))
        : [],
      fastag: data?.fastag
        ? {
            ...data.fastag,
            label: hideProviderBrand(data.fastag.label, "FASTag"),
            liveName: data.fastag.liveName
              ? hideProviderBrand(data.fastag.liveName, "FASTag")
              : data.fastag.liveName,
          }
        : null,
      // Only surface errors when the request failed — avoid leaking internal status messages.
      error: ok ? "" : hideProviderBrand(data?.error || data?.message || data?.blockReason || ""),
    };
  } catch {
    return {
      ok: false,
      blocked: true,
      categories: [],
      fastag: null,
      error: "Bill payment menu unavailable.",
    };
  }
}

export async function fetchBbpsBillers(category: string): Promise<{
  ok: boolean;
  billers: BbpsBiller[];
  title?: string;
  error?: string;
  blocked?: boolean;
}> {
  try {
    const params = new URLSearchParams({
      purpose: "bbps-billers",
      category: String(category || "").trim(),
    });
    const { data } = await bbpsGet(params.toString());
    return {
      ok: Boolean(data?.ok),
      billers: Array.isArray(data?.billers)
        ? data.billers.map((b: BbpsBiller) => ({
            ...b,
            billerName: hideProviderBrand(b.billerName, "Biller"),
            place: b.place ? hideProviderBrand(b.place) : b.place,
          }))
        : [],
      title: hideProviderBrand(data?.title || ""),
      error: hideProviderBrand(data?.error || data?.message || ""),
      blocked: Boolean(data?.blocked),
    };
  } catch {
    return { ok: false, billers: [], error: "Billers unavailable." };
  }
}

export async function fetchBbpsBillerDetails(
  billerId: string,
  category?: string,
): Promise<BbpsBillerDetails> {
  try {
    const params = new URLSearchParams({
      purpose: "bbps-biller",
      biller_id: String(billerId || "").trim(),
    });
    const cat = String(category || "").trim();
    if (cat) params.set("category", cat);
    const { data } = await bbpsGet(params.toString());
    if (!data?.ok) {
      return {
        ok: false,
        billerId: "",
        billerName: "",
        fetchRequirement: "MANDATORY",
        params: [],
        paymentBy: "wallet",
        walletAllowed: true,
        error: hideProviderBrand(data?.error || data?.message || "Biller details unavailable.", "Biller details unavailable."),
      };
    }
    return {
      ok: true,
      billerId: String(data.billerId || ""),
      billerName: hideProviderBrand(data.billerName || "", "Biller"),
      fetchRequirement: String(data.fetchRequirement || "MANDATORY"),
      params: Array.isArray(data.params)
        ? data.params.map((p: BbpsParam) => ({
            ...p,
            paramName: hideProviderBrand(p.paramName, "Field"),
            values: Array.isArray(p.values) ? p.values.map((v) => hideProviderBrand(v, v)) : p.values,
          }))
        : [],
      paymentBy: String(data.paymentBy || "wallet"),
      walletAllowed: data.walletAllowed !== false,
    };
  } catch {
    return {
      ok: false,
      billerId: "",
      billerName: "",
      fetchRequirement: "MANDATORY",
      params: [],
      paymentBy: "wallet",
      walletAllowed: true,
      error: "Biller details unavailable.",
    };
  }
}

/** Read-only bill fetch — does not debit Pay2All wallet. */
export async function fetchBbpsBill(body: {
  billerId: string;
  params: Record<string, string>;
  mobileNumber: string;
  serviceType?: "bill" | "fastag";
  category?: string;
}): Promise<BbpsFetchResult> {
  await ensureCsrfToken();
  try {
    const res = await fetch("/api/recharge-orders", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...browserSessionHeaders(),
      },
      body: JSON.stringify({
        purpose: "bbps-fetch",
        billerId: body.billerId,
        params: body.params,
        mobileNumber: body.mobileNumber,
        serviceType: body.serviceType || "bill",
        category: body.category || "",
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        amount: null,
        amountInr: null,
        referenceId: "",
        customerName: "",
        billNumber: "",
        dueDate: "",
        billDate: "",
        billPeriod: "",
        additionalInfo: [],
        error: hideProviderBrand(data?.error || data?.message || "Bill fetch failed.", "Bill fetch failed."),
      };
    }
    return {
      ok: true,
      amount: data.amount ?? null,
      amountInr: data.amountInr ?? null,
      referenceId: String(data.referenceId || ""),
      customerName: hideProviderBrand(data.customerName || ""),
      billNumber: String(data.billNumber || ""),
      dueDate: String(data.dueDate || ""),
      billDate: String(data.billDate || ""),
      billPeriod: hideProviderBrand(data.billPeriod || ""),
      additionalInfo: Array.isArray(data.additionalInfo)
        ? data.additionalInfo.map((row: { name?: string; value?: string }) => ({
            name: hideProviderBrand(row?.name || "", "Info"),
            value: hideProviderBrand(row?.value || ""),
          }))
        : [],
      message: hideProviderBrand(data.message || ""),
    };
  } catch {
    return {
      ok: false,
      amount: null,
      amountInr: null,
      referenceId: "",
      customerName: "",
      billNumber: "",
      dueDate: "",
      billDate: "",
      billPeriod: "",
      additionalInfo: [],
      error: "Bill fetch failed.",
    };
  }
}
