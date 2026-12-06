import {
  formatDisplayInr,
  formatDisplayPi,
  formatDisplayUsd,
} from "../lib/displayPrice";
import { formatLiveRateLabel } from "../lib/usdInrRate";
import { useUsdInrRate } from "../hooks/useUsdInrRate";

/** Shared package/service price: bold ₹, $, Live Rate, small GCV π. */
export function TriplePrice({
  inr,
  perPerson = false,
  className = "triple-price",
  prefix,
  showLiveRate = true,
}: {
  inr: number;
  perPerson?: boolean;
  className?: string;
  /** Optional lead text on the INR line, e.g. "From ". */
  prefix?: string;
  showLiveRate?: boolean;
}) {
  const usdInr = useUsdInrRate();
  const inrLine = `${prefix ?? ""}${formatDisplayInr(inr)}${perPerson ? " per person" : ""}`;
  return (
    <div className={className}>
      <div className="triple-price-inr">{inrLine}</div>
      <div className="triple-price-usd">{formatDisplayUsd(inr, usdInr)}</div>
      {showLiveRate ? (
        <div className="triple-price-live">{formatLiveRateLabel(usdInr)}</div>
      ) : null}
      <div className="triple-price-pi">{formatDisplayPi(inr, usdInr)}</div>
    </div>
  );
}
