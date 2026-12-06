import {
  formatDisplayInr,
  formatDisplayPi,
  formatDisplayUsd,
} from "../lib/displayPrice";

/** Shared 3-line package price: bold ₹, then $, then small π. */
export function TriplePrice({
  inr,
  perPerson = false,
  className = "triple-price",
  prefix,
}: {
  inr: number;
  perPerson?: boolean;
  className?: string;
  /** Optional lead text on the INR line, e.g. "From ". */
  prefix?: string;
}) {
  const inrLine = `${prefix ?? ""}${formatDisplayInr(inr)}${perPerson ? " per person" : ""}`;
  return (
    <div className={className}>
      <div className="triple-price-inr">{inrLine}</div>
      <div className="triple-price-usd">{formatDisplayUsd(inr)}</div>
      <div className="triple-price-pi">{formatDisplayPi(inr)}</div>
    </div>
  );
}
