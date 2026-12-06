/** Package price display: INR → USD (÷ live USD-INR) → Pi (USD ÷ 314159 GCV). */

import { PI_USD_VALUE } from "./pi";
import { FALLBACK_USD_INR } from "./usdInrRate";

export function inrToDisplayUsd(inr: number, usdInr: number = FALLBACK_USD_INR): number {
  const rate = usdInr > 0 ? usdInr : FALLBACK_USD_INR;
  const n = Number(inr) || 0;
  return Math.round((n / rate) * 100) / 100;
}

/** Pi amount from INR via live USD then fixed GCV (1 Pi = $314159). */
export function inrToDisplayPi(inr: number, usdInr: number = FALLBACK_USD_INR): number {
  const usd = inrToDisplayUsd(inr, usdInr);
  return usd / PI_USD_VALUE;
}

export function formatDisplayInr(inr: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(inr) || 0);
}

export function formatDisplayUsd(inr: number, usdInr: number = FALLBACK_USD_INR): string {
  const usd = inrToDisplayUsd(inr, usdInr);
  const whole = Number.isInteger(usd);
  return `$${whole ? usd.toFixed(0) : usd.toFixed(2)}`;
}

export function formatDisplayPi(inr: number, usdInr: number = FALLBACK_USD_INR): string {
  const pi = inrToDisplayPi(inr, usdInr);
  if (!Number.isFinite(pi) || pi <= 0) return "0 π";
  return `${pi.toFixed(7).replace(/\.?0+$/, "")} π`;
}
