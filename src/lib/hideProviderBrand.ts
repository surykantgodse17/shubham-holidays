/** Strip the bill/recharge supplier brand from any string that can appear on screen. */
const PROVIDER_BRAND_SOURCE = String.raw`pay\s*2\s*all|pay2all|pay\s*२\s*ऑल|पे\s*२\s*ऑल|पाय\s*2\s*ऑल`;

function providerBrandRe() {
  return new RegExp(PROVIDER_BRAND_SOURCE, "gi");
}

export function containsProviderBrand(value: unknown): boolean {
  return providerBrandRe().test(String(value || ""));
}

export function hideProviderBrand(value: unknown, fallback = ""): string {
  const raw = String(value ?? "");
  if (!raw) return fallback;
  if (!containsProviderBrand(raw)) return raw;
  const cleaned = raw
    .replace(providerBrandRe(), " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
  return cleaned || fallback;
}
