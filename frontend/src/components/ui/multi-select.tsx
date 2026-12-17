"use client";

import { useEffect, useId, useRef, useState } from "react";
import { IconChevronDown } from "@/components/ui/icons";

export type MultiSelectOption = {
  id: string;
  label: string;
  hint?: string;
};

type MultiSelectProps = {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  error?: string;
  emptyMessage?: string;
};

/**
 * Sélection multiple accessible : bouton déclencheur + panneau de cases à cocher.
 * Échap referme le panneau et rend le focus au bouton.
 */
export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  placeholder = "Choisir un ou plusieurs collaborateurs",
  error,
  emptyMessage = "Aucun collaborateur disponible",
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const labelId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  };

  const selectedLabels = options
    .filter((option) => selected.includes(option.id))
    .map((option) => option.label);
  const summary =
    selectedLabels.length === 0
      ? placeholder
      : selectedLabels.length <= 2
        ? selectedLabels.join(", ")
        : `${selectedLabels.length} collaborateurs sélectionnés`;

  return (
    <div className="field multiselect" ref={containerRef}>
      <span className="field__label" id={labelId}>
        {label}
      </span>
      <button
        ref={buttonRef}
        type="button"
        className={`multiselect__trigger${error ? " input--invalid" : ""}${selectedLabels.length ? " multiselect__trigger--filled" : ""}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        aria-describedby={error ? `${panelId}-error` : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpen(false);
          }
        }}
      >
        <span className="multiselect__summary">{summary}</span>
        <IconChevronDown className={`multiselect__chevron${open ? " is-open" : ""}`} />
      </button>
      {open && (
        <div className="multiselect__panel" id={panelId} role="group" aria-labelledby={labelId}>
          {options.length === 0 ? (
            <p className="muted multiselect__empty">{emptyMessage}</p>
          ) : (
            <ul className="multiselect__list">
              {options.map((option) => {
                const checked = selected.includes(option.id);
                const optionId = `${panelId}-${option.id}`;
                return (
                  <li key={option.id}>
                    <label className="multiselect__option" htmlFor={optionId}>
                      <input
                        id={optionId}
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(option.id)}
                      />
                      <span>
                        <span className="multiselect__option-label">{option.label}</span>
                        {option.hint && <span className="multiselect__option-hint">{option.hint}</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {error && (
        <p className="field__error" id={`${panelId}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
