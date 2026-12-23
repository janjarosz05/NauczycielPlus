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
  /** Pokazuje obok przyciski − i +, które zmieniają liczbę o tyle. O tyle samo zmieniają ją strzałki ↑ i ↓. */
  step?: number;
  /** Od tej liczby zaczyna „+” w pustym polu. */
  start?: number;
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
  step,
  start,
  className,
  id,
  "aria-label": ariaLabel,
  placeholder,
}: Props) {
  // Tekst w trakcie edycji; null, gdy pole nie ma fokusu.
  const [draft, setDraft] = useState<string | null>(null);
  const opts = { min, max, integer };
  const shown = draft ?? (value === null ? "" : formatNumberText(value));

  const nudge = (by: number) => {
    const now = parseNumberText(shown, { integer }) ?? value;
    // Puste pole zaczyna od typowej wartości, a zejście pod najmniejszą opróżnia pole opcjonalne.
    const next =
      now === null
        ? commitNumberText(formatNumberText(start ?? min ?? 0), opts, 0)
        : allowEmpty && min !== undefined && now + by <= min
          ? null
          : commitNumberText(formatNumberText(now + by), opts, now);
    if (draft !== null) setDraft(next === null ? "" : formatNumberText(next));
    if (next !== value) onChange(next);
  };
  const side = (by: number, sign: string) => (
    <button
      type="button"
      // Pomoc dla myszy i palca. Z klawiatury to samo robią strzałki w polu, więc przyciski nie zatrzymują Tab.
      tabIndex={-1}
      aria-hidden
      disabled={value === null ? by < 0 : by < 0 ? min !== undefined && value <= min : max !== undefined && value >= max}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => nudge(by)}
    >
      {sign}
    </button>
  );

  const field = (
    <input
      id={id}
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      aria-label={ariaLabel}
      placeholder={placeholder}
      autoComplete="off"
      className={step ? undefined : className}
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
        if (step && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          e.preventDefault();
          nudge(e.key === "ArrowUp" ? step : -step);
        }
      }}
    />
  );
  if (!step) return field;
  // Pole stoi w kodzie pierwsze, bo podpis (<label>) wskazuje pierwszą kontrolkę. Kolejność na ekranie ustawia CSS.
  return (
    <span className={`input stepper ${className ?? ""}`}>
      {field}
      {side(-step, "−")}
      {side(step, "+")}
    </span>
  );
}
