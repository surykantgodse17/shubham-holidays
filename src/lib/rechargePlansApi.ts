import { browserSessionHeaders, ensureCsrfToken } from "./csrf";
import { hideProviderBrand } from "./hideProviderBrand";

export type Pay2allPlan = {
  id: string;
  amount: number;
  validity: string;
  description: string;
  data: string;
  category: string;
};

export type Pay2allCircle = {
  circleId: number;
  name: string;
};

type PlansResponse = {
  ok?: boolean;
  plans?: Pay2allPlan[];
  categories?: string[];
  error?: string;
  message?: string;
  providerName?: string;
  circleName?: string | null;
  count?: number;
};

type CirclesResponse = {
  ok?: boolean;
  circles?: Pay2allCircle[];
  error?: string;
};

async function rechargeGet(qs: string) {
  await ensureCsrfToken();
  const res = await fetch(`/api/recharge-orders?${qs}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...browserSessionHeaders(),
    },
  });
  return res.json();
}

/** Folded Plan Lookup — GET /api/recharge-orders?purpose=plans&provider_id=&circle_id= */
export async function fetchRechargePlans(opts: {
  providerId: number;
  circleId?: number | null;
}): Promise<{ ok: boolean; plans: Pay2allPlan[]; categories: string[]; error?: string }> {
  const params = new URLSearchParams({
    purpose: "plans",
    provider_id: String(opts.providerId),
  });
  if (opts.circleId != null && Number(opts.circleId) > 0) {
    params.set("circle_id", String(opts.circleId));
  }
  try {
    const data = (await rechargeGet(params.toString())) as PlansResponse;
    if (!data?.ok || !Array.isArray(data.plans) || !data.plans.length) {
      return {
        ok: false,
        plans: [],
        categories: [],
        error: hideProviderBrand(data?.error || data?.message || "Plans unavailable.", "Plans unavailable."),
      };
    }
    return {
      ok: true,
      plans: data.plans.map((plan) => ({
        ...plan,
        validity: hideProviderBrand(plan.validity),
        description: hideProviderBrand(plan.description),
        data: hideProviderBrand(plan.data),
        category: hideProviderBrand(plan.category, "Other") || "Other",
      })),
      categories: Array.isArray(data.categories)
        ? data.categories.map((c) => hideProviderBrand(c, "Other")).filter(Boolean)
        : [],
    };
  } catch {
    return { ok: false, plans: [], categories: [], error: "Plans unavailable." };
  }
}

/** Telecom circles for mobile — GET /api/recharge-orders?purpose=circles */
export async function fetchRechargeCircles(): Promise<{
  ok: boolean;
  circles: Pay2allCircle[];
  error?: string;
}> {
  try {
    const data = (await rechargeGet("purpose=circles")) as CirclesResponse;
    if (!data?.ok || !Array.isArray(data.circles) || !data.circles.length) {
      return {
        ok: false,
        circles: [],
        error: hideProviderBrand(data?.error || "Circles unavailable.", "Circles unavailable."),
      };
    }
    return {
      ok: true,
      circles: data.circles.map((c) => ({
        ...c,
        name: hideProviderBrand(c.name, "Circle"),
      })),
    };
  } catch {
    return { ok: false, circles: [], error: "Circles unavailable." };
  }
}
