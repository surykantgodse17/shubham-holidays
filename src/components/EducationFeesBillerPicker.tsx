import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { BbpsBiller } from "../lib/bbpsApi";
import { formatEducationFeesPlaceLine } from "../lib/educationFeesPlace";
import { useI18n } from "../i18n/I18nProvider";

const ROW_HEIGHT = 68;
const OVERSCAN = 8;

export function billerInitials(name: string): string {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "";
  const first = words[0].charAt(0);
  const second = words[1] ? words[1].charAt(0) : words[0].charAt(1);
  return `${first}${second || ""}`.toUpperCase();
}

function billerPlaceLine(biller: BbpsBiller): string {
  const place = formatEducationFeesPlaceLine(String(biller.place || ""));
  return place || biller.billerId;
}

export function EducationFeesBillerPicker({
  billers,
  loading,
  selectedId,
  disabled,
  onSelect,
}: {
  billers: BbpsBiller[];
  loading: boolean;
  selectedId: string;
  disabled?: boolean;
  onSelect: (billerId: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [scrollTop, setScrollTop] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = billers.find((biller) => biller.billerId === selectedId) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return billers;
    return billers.filter((biller) => {
      const name = biller.billerName.toLowerCase();
      const id = biller.billerId.toLowerCase();
      const place = String(biller.place || "").toLowerCase();
      const shown = formatEducationFeesPlaceLine(String(biller.place || "")).toLowerCase();
      return name.includes(q) || id.includes(q) || place.includes(q) || shown.includes(q);
    });
  }, [billers, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setScrollTop(0);
    const id = window.setTimeout(() => searchRef.current?.focus(), 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const viewport = 420;
  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewport / ROW_HEIGHT) + OVERSCAN * 2;
  const end = Math.min(filtered.length, start + visibleCount);
  const visible = filtered.slice(start, end);

  return (
    <>
      <button
        type="button"
        id="bp-biller"
        className="edu-biller-trigger"
        disabled={disabled || loading || !billers.length}
        onClick={() => setOpen(true)}
      >
        {loading
          ? t("bills.loadingBillers")
          : selected
            ? selected.billerName
            : billers.length
              ? t("bills.selectBiller")
              : t("bills.noBillers")}
      </button>

      {open
        ? createPortal(
        <div className="edu-biller-overlay" role="presentation" onClick={() => setOpen(false)}>
          <div
            className="edu-biller-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edu-biller-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="edu-biller-head">
              <h2 id="edu-biller-title">{t("bills.selectBiller")}</h2>
              <button
                type="button"
                className="edu-biller-close"
                aria-label={t("bills.closeBillerPicker")}
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
            <label className="edu-biller-search">
              <svg className="edu-biller-search-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M16 16.5 20 20.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                value={query}
                placeholder={t("bills.searchBiller")}
                autoComplete="off"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setScrollTop(0);
                  if (listRef.current) listRef.current.scrollTop = 0;
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </label>
            <div
              ref={listRef}
              className="edu-biller-list"
              role="listbox"
              aria-label={t("bills.selectBiller")}
              onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
            >
              {filtered.length ? (
                <div className="edu-biller-list-inner" style={{ height: filtered.length * ROW_HEIGHT }}>
                  {visible.map((biller, index) => {
                    const rowIndex = start + index;
                    return (
                      <button
                        type="button"
                        key={biller.billerId}
                        role="option"
                        aria-selected={biller.billerId === selectedId}
                        className="edu-biller-row"
                        style={{ top: rowIndex * ROW_HEIGHT, height: ROW_HEIGHT }}
                        onClick={() => {
                          onSelect(biller.billerId);
                          setOpen(false);
                        }}
                      >
                        <span className="edu-biller-badge">{billerInitials(biller.billerName)}</span>
                        <span className="edu-biller-copy">
                          <span className="edu-biller-name">{biller.billerName}</span>
                          <span className="edu-biller-meta">{billerPlaceLine(biller)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="edu-biller-empty">{t("bills.noBillerMatch")}</p>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )
        : null}
    </>
  );
}
