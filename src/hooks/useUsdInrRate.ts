import { useEffect, useState } from "react";
import { FALLBACK_USD_INR, loadUsdInrRate, peekUsdInrRate } from "../lib/usdInrRate";

/** Live USD→INR (24h cache). Starts with peek/fallback, then refreshes. */
export function useUsdInrRate(): number {
  const [rate, setRate] = useState<number>(() => peekUsdInrRate() || FALLBACK_USD_INR);

  useEffect(() => {
    let cancelled = false;
    loadUsdInrRate().then((next) => {
      if (!cancelled && next > 0) setRate(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return rate;
}
