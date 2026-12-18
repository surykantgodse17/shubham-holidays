import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import {
  airportDetail,
  airportLabel,
  findAirportByCode,
  searchAirports,
  type Airport,
} from "../data/airports";

type Props = {
  id: string;
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
};

export function AirportTypeahead({
  id,
  value,
  onChange,
  placeholder = "Type city, airport, or IATA",
  required,
  disabled,
  "aria-label": ariaLabel,
}: Props) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const selected = findAirportByCode(value);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const text = editing ? draft : selected ? airportLabel(selected) : value;
  const query = editing ? draft : "";
  const suggestions = open ? searchAirports(query, 12) : [];

  useEffect(() => {
    function onDocPointer(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setEditing(false);
      }
    }
    document.addEventListener("mousedown", onDocPointer);
    return () => document.removeEventListener("mousedown", onDocPointer);
  }, []);

  function pick(airport: Airport) {
    onChange(airport.code);
    setDraft(airportLabel(airport));
    setEditing(false);
    setOpen(false);
  }

  function onInputChange(raw: string) {
    setEditing(true);
    setDraft(raw);
    setOpen(true);
    setActive(0);
    const exactCode = raw.trim().toUpperCase();
    if (/^[A-Z]{3}$/.test(exactCode)) {
      const hit = findAirportByCode(exactCode);
      if (hit) onChange(hit.code);
    }
  }

  function onBlurCommit() {
    window.setTimeout(() => {
      if (!wrapRef.current?.contains(document.activeElement)) {
        setOpen(false);
        if (editing && draft.trim()) {
          const hit = searchAirports(draft, 1)[0];
          if (hit) {
            pick(hit);
            return;
          }
        }
        setEditing(false);
      }
    }, 120);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setEditing(true);
      setDraft(text);
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(0, suggestions.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && suggestions[active]) {
      e.preventDefault();
      pick(suggestions[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setEditing(false);
    }
  }

  return (
    <div className="airport-typeahead" ref={wrapRef}>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && suggestions[active] ? `${listId}-${suggestions[active].code}` : undefined
        }
        aria-label={ariaLabel}
        value={text}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onInputChange(e.target.value)}
        onFocus={() => {
          setEditing(true);
          setDraft(selected ? airportLabel(selected) : value);
          setOpen(true);
          setActive(0);
        }}
        onBlur={onBlurCommit}
        onKeyDown={onKeyDown}
      />
      {open && suggestions.length > 0 ? (
        <ul id={listId} className="airport-typeahead-list" role="listbox">
          {suggestions.map((a, i) => (
            <li
              key={a.code}
              id={`${listId}-${a.code}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? "is-active" : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(a);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="airport-typeahead-code">{a.code}</span>
              <span className="airport-typeahead-meta">
                <strong>{a.city}</strong>
                <span>{airportDetail(a)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {open && query.trim() && suggestions.length === 0 ? (
        <div className="airport-typeahead-empty" role="status">
          No airports match “{query.trim()}”
        </div>
      ) : null}
    </div>
  );
}
