import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PI_USD_VALUE } from "../lib/pi";
import { loadUsdInrRateStrict, USD_INR_SOURCE_LABEL } from "../lib/usdInrRate";
import { useI18n } from "../i18n/I18nProvider";

const DEFAULT_PI = "0.0000000";
const PI_INPUT_RE = /^\d*(\.\d{0,7})?$/;

type Currency = "USD" | "INR";

type RateState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; rate: number }
  | { status: "error" };

function formatPiAmount(amount: number): string {
  const n = Number.isFinite(amount) && amount > 0 ? amount : 0;
  return n.toFixed(7);
}

function formatMoney(amount: number, currency: Currency): string {
  const n = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return currency === "USD" ? `$${formatted}` : `₹${formatted}`;
}

function parsePiInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === ".") return 0;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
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
}: {
  className: string;
  onClick: () => void;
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
      <CalculatorIcon />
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
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [piInput, setPiInput] = useState(DEFAULT_PI);
  const [currency, setCurrency] = useState<Currency>("USD");
  const [rateState, setRateState] = useState<RateState>({ status: "idle" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || currency !== "INR") return;
    let cancelled = false;
    setRateState({ status: "loading" });
    loadUsdInrRateStrict().then((result) => {
      if (cancelled) return;
      if (result.ok) setRateState({ status: "ready", rate: result.rate });
      else setRateState({ status: "error" });
    });
    return () => {
      cancelled = true;
    };
  }, [open, currency]);

  const piAmount = parsePiInput(piInput);
  const usdValue = piAmount * PI_USD_VALUE;
  const inrReady = rateState.status === "ready";
  const resultValue =
    currency === "USD" ? usdValue : inrReady ? usdValue * rateState.rate : null;

  const resultLine = useMemo(() => {
    const piLabel = `${formatPiAmount(piAmount)} Pi`;
    if (currency === "USD") return `${piLabel} = ${formatMoney(usdValue, "USD")}`;
    if (resultValue == null) return `${piLabel} = —`;
    return `${piLabel} = ${formatMoney(resultValue, "INR")}`;
  }, [currency, piAmount, resultValue, usdValue]);

  function onPiChange(next: string) {
    if (next === "" || PI_INPUT_RE.test(next)) setPiInput(next);
  }

  function onPiBlur() {
    setPiInput(formatPiAmount(parsePiInput(piInput)));
  }

  async function copyResult() {
    if (currency === "INR" && resultValue == null) return;
    try {
      await navigator.clipboard.writeText(resultLine);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  if (!open || typeof document === "undefined") return null;

  const copyDisabled = currency === "INR" && resultValue == null;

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

        <label className="pi-gcv-label" htmlFor={inputId}>
          {t("calc.enterPi")}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          className="pi-gcv-input"
          type="number"
          inputMode="decimal"
          min={0}
          step={0.0000001}
          placeholder={DEFAULT_PI}
          value={piInput}
          onChange={(e) => onPiChange(e.target.value)}
          onBlur={onPiBlur}
        />

        <div className="pi-gcv-currency" role="group" aria-label={t("calc.currency")}>
          <button
            type="button"
            className={`pi-gcv-currency-btn${currency === "USD" ? " active" : ""}`}
            aria-pressed={currency === "USD"}
            onClick={() => setCurrency("USD")}
          >
            USD ($)
          </button>
          <button
            type="button"
            className={`pi-gcv-currency-btn${currency === "INR" ? " active" : ""}`}
            aria-pressed={currency === "INR"}
            onClick={() => setCurrency("INR")}
          >
            INR (₹)
          </button>
        </div>

        <div className="pi-gcv-result" aria-live="polite">
          <p className="pi-gcv-result-label">{t("calc.result")}</p>
          <p className="pi-gcv-result-value">{resultLine}</p>
          {currency === "INR" && rateState.status === "loading" ? (
            <p className="pi-gcv-fx">{t("calc.rateLoading")}</p>
          ) : null}
          {currency === "INR" && rateState.status === "ready" ? (
            <p className="pi-gcv-fx">
              {t("calc.rateUsed")}: 1 USD = ₹
              {rateState.rate.toFixed(4)} ({USD_INR_SOURCE_LABEL})
            </p>
          ) : null}
          {currency === "INR" && rateState.status === "error" ? (
            <p className="pi-gcv-fx pi-gcv-fx-error">{t("calc.rateError")}</p>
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
