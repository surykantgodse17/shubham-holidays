import { OFFICE_TIMING_EN } from "../lib/contact";

/** English office hours — no layout chrome. */
export function OfficeTiming({ className = "ink-soft text-085" }: { className?: string }) {
  return <p className={className}>{OFFICE_TIMING_EN}</p>;
}
