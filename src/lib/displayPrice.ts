/** Package price display: INR → USD (÷88) → Pi (÷11000). Display-only; Pi payment still uses server GCV. */

export const DISPLAY_INR_PER_USD = 88;
export const DISPLAY_INR_PER_PI = 11000;

export function inrToDisplayUsd(inr: number): number {
  const n = Number(inr) || 0;
  return Math.round(n / DISPLAY_INR_PER_USD);
}

export function inrToDisplayPi(inr: number): number {
  const n = Number(inr) || 0;
  return n / DISPLAY_INR_PER_PI;
}

export function formatDisplayInr(inr: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(inr) || 0);
}

export function formatDisplayUsd(inr: number): string {
  return `$${inrToDisplayUsd(inr)}`;
}

export function formatDisplayPi(inr: number): string {
  const pi = inrToDisplayPi(inr);
  if (!Number.isFinite(pi) || pi <= 0) return "0 π";
  const fixed = pi >= 1 ? pi.toFixed(4) : pi.toFixed(7);
  return `${fixed.replace(/\.?0+$/, "")} π`;
}
