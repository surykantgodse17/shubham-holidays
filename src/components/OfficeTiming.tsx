import { OFFICE_TIMING_EN, OFFICE_TIMING_MR } from "../lib/contact";

/** Bilingual office hours — Marathi + English, no layout chrome. */
export function OfficeTiming({ className = "ink-soft text-085" }: { className?: string }) {
  return (
    <p className={className}>
      {OFFICE_TIMING_MR}
      <br />
      {OFFICE_TIMING_EN}
    </p>
  );
}
