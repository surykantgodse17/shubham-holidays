import { formatINR } from "../data/mock";
import { formatPi, formatPiPlain, inrToPi, inrToUsd } from "../lib/pi";

/**
 * Single INR / Pi / USD block using the same fixed catalog FX as Hotels & Flights
 * (`DEMO_INR_PER_USD` → GCV π). One of each — no duplicated ₹ or π lines.
 */
export function CatalogTriplePrice({
  inr,
  className = "triple-price",
  prefix,
  perLabel,
}: {
  inr: number;
  className?: string;
  /** Optional lead text on the INR line, e.g. "From ". */
  prefix?: string;
  /** Optional suffix on the INR line, e.g. " per seat". */
  perLabel?: string;
}) {
  const amount = Number(inr) || 0;
  const usd = inrToUsd(amount);
  const pi = inrToPi(amount);
  const usdWhole = Number.isInteger(usd);
  const inrLine = `${prefix ?? ""}${formatINR(amount)}${perLabel ? ` ${perLabel}` : ""}`;
  const usdLine = `$${usdWhole ? usd.toFixed(0) : usd.toFixed(2)}`;
  const piLine = amount > 0 ? `${formatPiPlain(pi)} π` : formatPi(0);

  return (
    <div className={className}>
      <div className="triple-price-inr">{inrLine}</div>
      <div className="triple-price-pi">{piLine}</div>
      <div className="triple-price-usd">{usdLine}</div>
    </div>
  );
}
