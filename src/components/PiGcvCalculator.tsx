import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PI_USD_VALUE, usdToPi } from "../lib/pi";
import {
  type CalcFxRates,
  type CalcFiatCode,
  CALC_FIAT_CODES,
  fiatToUsd,
  loadCalcFxRatesStrict,
  USD_INR_SOURCE_LABEL,
  usdToFiat,
} from "../lib/usdInrRate";
import { useI18n } from "../i18n/I18nProvider";

const DEFAULT_PI = "0.0000000";
const PI_INPUT_RE = /^\d*(\.\d{0,7})?$/;
const FIAT_INPUT_RE = /^\d*(\.\d{0,2})?$/;

type RateState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; rates: CalcFxRates }
  | { status: "error" };

type EditSource = "fiat" | "pi";

const CURRENCY_SYMBOL: Record<CalcFiatCode, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  CNY: "¥",
  AUD: "A$",
  CAD: "C$",
  CHF: "Fr",
  AED: "د.إ",
  SGD: "S$",
  INR: "₹",
};

const ZERO_DECIMAL: Partial<Record<CalcFiatCode, boolean>> = {
  JPY: true,
};

function formatPiAmount(amount: number): string {
  const n = Number.isFinite(amount) && amount > 0 ? amount : 0;
  return n.toFixed(7);
}

function formatFiatAmount(amount: number, code: CalcFiatCode): string {
  const n = Number.isFinite(amount) ? amount : 0;
  const decimals = ZERO_DECIMAL[code] ? 0 : 2;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
  return `${CURRENCY_SYMBOL[code]}${formatted}`;
}

function formatInr(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return `₹${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}`;
}

function formatUsd(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return `$${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}`;
}

function parseAmount(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === ".") return 0;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function fiatInputString(amount: number, code: CalcFiatCode): string {
  const n = Number.isFinite(amount) ? amount : 0;
  if (n <= 0) return "";
  const decimals = ZERO_DECIMAL[code] ? 0 : 2;
  return decimals === 0 ? String(Math.round(n)) : n.toFixed(2);
}

function CalculatorIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <rect x="7.4" y="5.4" width="9.2" height="3.4" rx="0.6" fill="currentColor" />
      <circle cx="9" cy="12" r="0.9" fill="currentColor" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" />
      <circle cx="15" cy="12" r="0.9" fill="currentColor" />
      <circle cx="9" cy="15.2" r="0.9" fill="currentColor" />
      <circle cx="12" cy="15.2" r="0.9" fill="currentColor" />
      <circle cx="15" cy="15.2" r="0.9" fill="currentColor" />
      <circle cx="9" cy="18.3" r="0.9" fill="currentColor" />
      <circle cx="12" cy="18.3" r="0.9" fill="currentColor" />
      <circle cx="15" cy="18.3" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function PiGcvCalculatorButton({
  className,
  onClick,
  showLabel = false,
}: {
  className: string;
  onClick: () => void;
  showLabel?: boolean;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={className}
      aria-label={t("calc.open")}
      title={t("calc.open")}
      onClick={onClick}
    >
      {showLabel ? (
        <span className="nav-color-icon nav-calc-icon" aria-hidden>
          <CalculatorIcon />
        </span>
      ) : (
        <CalculatorIcon />
      )}
      {showLabel ? <span className="nav-menu-label">{t("calc.title")}</span> : null}
    </button>
  );
}

export function PiGcvCalculator({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const fiatInputId = useId();
  const piInputId = useId();
  const fiatRef = useRef<HTMLInputElement>(null);
  const [editSource, setEditSource] = useState<EditSource>("fiat");
  const [fiatInput, setFiatInput] = useState("");
  const [piInput, setPiInput] = useState(DEFAULT_PI);
  const [currency, setCurrency] = useState<CalcFiatCode>("USD");
  const [rateState, setRateState] = useState<RateState>({ status: "idle" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setEditSource("fiat");
    const timer = window.setTimeout(() => fiatRef.current?.focus(), 20);
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("pi-gcv-calc-open");
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove("pi-gcv-calc-open");
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRateState({ status: "loading" });
    loadCalcFxRatesStrict().then((result) => {
      if (cancelled) return;
      if (result.ok) setRateState({ status: "ready", rates: result.rates });
      else setRateState({ status: "error" });
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const ratesReady = rateState.status === "ready";
  const rates = ratesReady ? rateState.rates : null;

  const piAmount = parseAmount(piInput);
  const fiatAmount = parseAmount(fiatInput);

  const derived = useMemo(() => {
    if (!rates) {
      return {
        pi: piAmount,
        usd: piAmount * PI_USD_VALUE,
        inr: null as number | null,
        fiat: fiatAmount,
      };
    }

    let pi = piAmount;
    let usd = 0;
    let fiat = fiatAmount;

    if (editSource === "fiat" && fiatAmount > 0) {
      usd = fiatToUsd(fiatAmount, currency, rates);
      pi = usdToPi(usd);
    } else if (piAmount > 0) {
      usd = piAmount * PI_USD_VALUE;
      fiat = usdToFiat(usd, currency, rates);
    }

    const inr = usd > 0 ? usd * rates.INR : 0;
    return { pi, usd, inr, fiat };
  }, [currency, editSource, fiatAmount, piAmount, rates]);

  function syncFromFiat(nextFiat: string, nextCurrency = currency) {
    setEditSource("fiat");
    setFiatInput(nextFiat);
    const amount = parseAmount(nextFiat);
    if (!rates || amount <= 0) {
      if (amount <= 0) setPiInput(DEFAULT_PI);
      return;
    }
    const usd = fiatToUsd(amount, nextCurrency, rates);
    setPiInput(formatPiAmount(usdToPi(usd)));
  }

  function syncFromPi(nextPi: string) {
    setEditSource("pi");
    setPiInput(nextPi);
    const amount = parseAmount(nextPi);
    if (!rates || amount <= 0) {
      if (amount <= 0) setFiatInput("");
      return;
    }
    const usd = amount * PI_USD_VALUE;
    setFiatInput(fiatInputString(usdToFiat(usd, currency, rates), currency));
  }

  function onFiatChange(next: string) {
    if (next !== "" && !FIAT_INPUT_RE.test(next)) return;
    syncFromFiat(next);
  }

  function onPiChange(next: string) {
    if (next === "" || PI_INPUT_RE.test(next)) syncFromPi(next);
  }

  function onFiatBlur() {
    if (!fiatInput) return;
    const amount = parseAmount(fiatInput);
    if (amount > 0) setFiatInput(fiatInputString(amount, currency));
  }

  function onPiBlur() {
    setPiInput(formatPiAmount(parseAmount(piInput)));
  }

  function onCurrencyChange(code: CalcFiatCode) {
    setCurrency(code);
    if (!rates) return;
    if (editSource === "pi" && piAmount > 0) {
      const usd = piAmount * PI_USD_VALUE;
      setFiatInput(fiatInputString(usdToFiat(usd, code, rates), code));
    } else if (fiatAmount > 0) {
      syncFromFiat(fiatInput, code);
    }
  }

  const showSelectedCurrencyRow = currency !== "USD" && currency !== "INR";

  const summaryLines = useMemo(() => {
    if (!ratesReady) return [];
    const { pi, usd, inr, fiat } = derived;
    if (pi <= 0 && fiat <= 0) return [];
    return [
      `π ${formatPiAmount(pi)}`,
      inr != null && inr > 0 ? formatInr(inr) : null,
      usd > 0 ? formatUsd(usd) : null,
      showSelectedCurrencyRow && fiat > 0
        ? `${currency}: ${formatFiatAmount(fiat, currency)}`
        : null,
    ].filter(Boolean) as string[];
  }, [currency, derived, ratesReady, showSelectedCurrencyRow]);

  async function copyResult() {
    if (summaryLines.length === 0) return;
    const text = summaryLines.join(" · ");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  if (!open || typeof document === "undefined") return null;

  const copyDisabled = summaryLines.length === 0 || !ratesReady;

  return createPortal(
    <div
      className="pi-gcv-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="pi-gcv-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="pi-gcv-head">
          <h2 id={titleId}>{t("calc.title")}</h2>
          <button
            type="button"
            className="pi-gcv-close"
            aria-label={t("calc.close")}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <p className="pi-gcv-rate">{t("calc.gcv")}</p>

        <label className="pi-gcv-label" htmlFor={fiatInputId}>
          {t("calc.enterFiat")}
        </label>
        <select
          className="pi-gcv-select"
          aria-label={t("calc.currency")}
          value={currency}
          onChange={(e) => onCurrencyChange(e.target.value as CalcFiatCode)}
        >
          {CALC_FIAT_CODES.map((code) => (
            <option key={code} value={code}>
              {code} ({CURRENCY_SYMBOL[code]})
            </option>
          ))}
        </select>
        <div className="pi-gcv-input-row">
          <span className="pi-gcv-input-symbol" aria-hidden>
            {CURRENCY_SYMBOL[currency]}
          </span>
          <input
            ref={fiatRef}
            id={fiatInputId}
            className="pi-gcv-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={fiatInput}
            onChange={(e) => onFiatChange(e.target.value)}
            onBlur={onFiatBlur}
          />
        </div>

        <label className="pi-gcv-label pi-gcv-label--pi" htmlFor={piInputId}>
          {t("calc.enterPi")}
        </label>
        <div className="pi-gcv-input-row pi-gcv-input-row--pi">
          <span className="pi-gcv-input-symbol pi-gcv-input-symbol--pi" aria-hidden>
            π
          </span>
          <input
            id={piInputId}
            className="pi-gcv-input pi-gcv-input--pi"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={DEFAULT_PI}
            value={piInput}
            onChange={(e) => onPiChange(e.target.value)}
            onBlur={onPiBlur}
          />
        </div>

        <div className="pi-gcv-result" aria-live="polite">
          <p className="pi-gcv-result-label">{t("calc.result")}</p>
          {!ratesReady && rateState.status === "loading" ? (
            <p className="pi-gcv-result-value pi-gcv-result-muted">{t("calc.rateLoading")}</p>
          ) : null}
          {rateState.status === "error" ? (
            <p className="pi-gcv-fx pi-gcv-fx-error">{t("calc.rateErrorFx")}</p>
          ) : null}
          {ratesReady ? (
            <ul className="pi-gcv-result-list">
              <li>
                <span className="pi-gcv-result-key">Pi</span>
                <span className="pi-gcv-result-val">π {formatPiAmount(derived.pi)}</span>
              </li>
              <li>
                <span className="pi-gcv-result-key">INR</span>
                <span className="pi-gcv-result-val">
                  {derived.inr != null && derived.inr > 0 ? formatInr(derived.inr) : "—"}
                </span>
              </li>
              <li>
                <span className="pi-gcv-result-key">USD</span>
                <span className="pi-gcv-result-val">
                  {derived.usd > 0 ? formatUsd(derived.usd) : "—"}
                </span>
              </li>
              {showSelectedCurrencyRow ? (
                <li>
                  <span className="pi-gcv-result-key">{currency}</span>
                  <span className="pi-gcv-result-val">
                    {derived.fiat > 0 ? formatFiatAmount(derived.fiat, currency) : "—"}
                  </span>
                </li>
              ) : null}
            </ul>
          ) : null}
          {ratesReady && rates ? (
            <p className="pi-gcv-fx">
              {t("calc.rateUsed")}: 1 USD ={" "}
              {currency === "USD"
                ? formatUsd(1)
                : formatFiatAmount(rates[currency], currency)}{" "}
              · 1 USD = {formatInr(rates.INR)} ({USD_INR_SOURCE_LABEL})
            </p>
          ) : null}
        </div>

        <button
          type="button"
          className="btn btn-sea pi-gcv-copy"
          onClick={copyResult}
          disabled={copyDisabled}
        >
          {copied ? t("calc.copied") : t("calc.copy")}
        </button>
      </div>
    </div>,
    document.body,
  );
}