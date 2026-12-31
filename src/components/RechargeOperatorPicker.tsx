import { useEffect, useId, useRef, useState } from "react";

export type RechargeOperatorOption = {
  id: string;
  name: string;
  shortName: string;
};

type RechargeOperatorPickerProps = {
  id?: string;
  operators: RechargeOperatorOption[];
  value: string;
  ariaLabel: string;
  onChange: (id: string) => void;
};

function operatorMark(op: RechargeOperatorOption) {
  return op.shortName.slice(0, 2);
}

export function RechargeOperatorPicker({
  id,
  operators,
  value,
  ariaLabel,
  onChange,
}: RechargeOperatorPickerProps) {
  const autoId = useId();
  const triggerId = id || autoId;
  const listId = `${triggerId}-list`;
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = operators.find((op) => op.id === value) || operators[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!selected) return null;

  return (
    <div className="recharge-op-picker" ref={rootRef}>
      <button
        type="button"
        id={triggerId}
        className="recharge-op-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`recharge-op-icon recharge-op-icon-${selected.id}`} aria-hidden>
          {operatorMark(selected)}
        </span>
        <span className="recharge-op-trigger-name">{selected.name}</span>
        <span className="recharge-op-caret" aria-hidden>
          ▾
        </span>
      </button>
      {open ? (
        <ul id={listId} className="recharge-op-menu" role="listbox" aria-label={ariaLabel}>
          {operators.map((op) => (
            <li key={op.id} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={op.id === value}
                className={`recharge-op-option${op.id === value ? " is-selected" : ""}`}
                onClick={() => {
                  onChange(op.id);
                  setOpen(false);
                }}
              >
                <span className={`recharge-op-icon recharge-op-icon-${op.id}`} aria-hidden>
                  {operatorMark(op)}
                </span>
                <span>{op.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
