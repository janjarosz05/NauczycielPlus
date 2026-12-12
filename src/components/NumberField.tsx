"use client";

import { useState } from "react";
import { commitNumberText, formatNumberText, parseNumberText } from "@/lib/numberField";

interface Props {
  value: number | null;
  /** Wywoływane tylko z poprawną liczbą (podczas pisania) albo z null, gdy allowEmpty i pole puste. */
  onChange: (n: number | null) => void;
  min?: number;
  max?: number;
  /** Domyślnie true: liczba całkowita. */
  integer?: boolean;
  /** Gdy true, puste pole oznacza null (pole opcjonalne). */
  allowEmpty?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  placeholder?: string;
}

/**
 * Pole liczbowe, które nie przeszkadza w pisaniu: podczas fokusu pokazuje tekst nauczyciela,
 * a wartość przycina dopiero przy wyjściu z pola (blur albo Enter).
 */
export function NumberField({
  value,
  onChange,
  min,
  max,
  integer = true,
  allowEmpty = false,
  className,
  id,
  "aria-label": ariaLabel,
  placeholder,
}: Props) {
  // Tekst w trakcie edycji; null, gdy pole nie ma fokusu.
  const [draft, setDraft] = useState<string | null>(null);
  const opts = { min, max, integer };
  const shown = draft ?? (value === null ? "" : formatNumberText(value));

  return (
    <input
      id={id}
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      aria-label={ariaLabel}
      placeholder={placeholder}
      className={className}
      value={shown}
      onFocus={() => setDraft(shown)}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        if (allowEmpty && text.trim() === "") {
          onChange(null);
          return;
        }
        const n = parseNumberText(text, opts);
        if (n !== null) onChange(n);
      }}
      onBlur={() => {
        const text = draft ?? shown;
        const next =
          allowEmpty && text.trim() === "" ? null : commitNumberText(text, opts, value ?? min ?? 0);
        if (next !== value) onChange(next);
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
