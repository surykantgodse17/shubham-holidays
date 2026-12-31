export function NewYearBanner() {
  return (
    <section className="ny-banner" aria-label="Happy New Year 2027">
      <span className="ny-banner-glow" aria-hidden="true" />
      <span className="ny-banner-spark ny-banner-spark-a" aria-hidden="true" />
      <span className="ny-banner-spark ny-banner-spark-b" aria-hidden="true" />
      <span className="ny-banner-spark ny-banner-spark-c" aria-hidden="true" />

      <div className="ny-banner-copy">
        <p className="ny-banner-badge">✨ 1 JANUARY 2027</p>
        <h2 className="ny-banner-heading">Happy New Year 2027!</h2>
        <p className="ny-banner-wish" lang="mr">
          नवीन वर्षाच्या हार्दिक शुभेच्छा
        </p>
        <p className="ny-banner-subtitle">
          Warm wishes from SHUBHAM HOLIDAYS. May 2027 bring you joyful journeys —
          flights, hotels, and holiday bookings are ready when you are.
        </p>
      </div>

      <div className="ny-banner-year" aria-hidden="true">
        <span className="ny-banner-year-kicker">WELCOME</span>
        <span className="ny-banner-year-num">2027</span>
        <span className="ny-banner-year-rule" />
      </div>
    </section>
  );
}
