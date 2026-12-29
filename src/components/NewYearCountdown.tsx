import { useEffect, useState } from "react";

/** 1 January 2027, 12:00 AM in Asia/Kolkata (IST, UTC+05:30). */
const NEW_YEAR_2027_IST_MS = Date.parse("2027-01-01T00:00:00+05:30");

type Remaining = {
  days: number;
  hours: number;
  mins: number;
  secs: number;
  ended: boolean;
};

function remainingUntilNewYear(nowMs: number): Remaining {
  const diff = NEW_YEAR_2027_IST_MS - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, mins: 0, secs: 0, ended: true };
  }
  const totalSecs = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSecs / 86400),
    hours: Math.floor((totalSecs % 86400) / 3600),
    mins: Math.floor((totalSecs % 3600) / 60),
    secs: totalSecs % 60,
    ended: false,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function NewYearCountdown() {
  const [remaining, setRemaining] = useState(() => remainingUntilNewYear(Date.now()));

  useEffect(() => {
    const tick = () => setRemaining(remainingUntilNewYear(Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const units = [
    { label: "DAYS", value: String(remaining.days) },
    { label: "HOURS", value: pad2(remaining.hours) },
    { label: "MINS", value: pad2(remaining.mins) },
    { label: "SECS", value: pad2(remaining.secs) },
  ] as const;

  return (
    <section className="ny-banner" aria-label="Happy New Year 2027 countdown">
      <div className="ny-banner-copy">
        <p className="ny-banner-badge">✨ COUNTDOWN TO 2027</p>
        <h2 className="ny-banner-heading">Happy New Year 2027!</h2>
        <p className="ny-banner-subtitle">
          Thank you for growing with SHUBHAM HOLIDAYS. Here's to a brighter, more prosperous 2027 —
          flight, hotel and holiday bookings stay open through the holidays.
        </p>
      </div>

      {remaining.ended ? (
        <p className="ny-banner-celebrate" role="status">
          Happy New Year 2027!
        </p>
      ) : (
        <div
          className="ny-banner-countdown"
          role="timer"
          aria-live="polite"
          aria-atomic="true"
          aria-label={`${remaining.days} days, ${remaining.hours} hours, ${remaining.mins} minutes, ${remaining.secs} seconds until 1 January 2027, 12:00 AM Asia/Kolkata`}
        >
          {units.map((unit, index) => (
            <div className="ny-banner-unit-wrap" key={unit.label}>
              {index > 0 ? (
                <span className="ny-banner-colon" aria-hidden="true">
                  :
                </span>
              ) : null}
              <div className="ny-banner-unit">
                <span className="ny-banner-value">{unit.value}</span>
                <span className="ny-banner-label">{unit.label}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
