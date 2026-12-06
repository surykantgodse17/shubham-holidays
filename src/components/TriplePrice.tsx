import {
  formatDisplayInr,
  formatDisplayPi,
  formatDisplayUsd,
} from "../lib/displayPrice";
import { useUsdInrRate } from "../hooks/useUsdInrRate";

/** Shared package/service price: bold ₹, then π, then $. Live FX used for calc only. */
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
  const usdInr = useUsdInrRate();
  const inrLine = `${prefix ?? ""}${formatDisplayInr(inr)}${perPerson ? " per person" : ""}`;
  return (
    <div className={className}>
      <div className="triple-price-inr">{inrLine}</div>
      <div className="triple-price-pi">{formatDisplayPi(inr, usdInr)}</div>
      <div className="triple-price-usd">{formatDisplayUsd(inr, usdInr)}</div>
    </div>
  );
}
