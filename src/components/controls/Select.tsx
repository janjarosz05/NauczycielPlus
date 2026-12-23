"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useDismiss } from "@/components/shell/useDismiss";
import { useFloating } from "./useFloating";

export interface Option<T extends string> {
  value: T;
  label: string;
  /** Jedno krótkie zdanie pod nazwą, gdy sama nazwa nie wystarcza do wyboru. */
  hint?: string;
}

interface Props<T extends string> {
  id?: string;
  /** Nazwa dla czytnika ekranu. Zbędna, gdy obok stoi <label htmlFor={id}>. */
  label?: string;
  value: T | null;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  /** Napis na przycisku, gdy nic nie jest wybrane. */
  placeholder?: string;
  /** Wygląd przycisku: pole w panelu (domyślnie) albo słowo w zdaniu na biurku. */
  className?: string;
}

/** Litery bez ogonków, żeby „ś” znalazło się też po naciśnięciu „s”. */
const plain = (s: string) => s.toLocaleLowerCase("pl").replace(/ł/g, "l").normalize("NFD").replace(/\p{M}/gu, "");

/** Pisanie dłużej niż tyle po poprzedniej literze zaczyna szukanie od nowa. */
const TYPING_MS = 700;

/**
 * Lista rozwijana aplikacji zamiast systemowej. Obsługa taka sama jak w każdej liście: strzałki, Home i End,
 * pierwsze litery nazwy, Enter albo spacja wybiera, Esc zamyka bez zmiany, Tab wybiera i idzie dalej.
 * Wzór: „Select-Only Combobox” z ARIA Authoring Practices.
 */
export function Select<T extends string>({ id, label, value, options, onChange, placeholder = "Wybierz", className = "input" }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = useId();
  const chosen = options.findIndex((o) => o.value === value);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(root, open, close);
  useFloating(button, list, open);

  // Wskazana pozycja zostaje w widocznej części długiej listy. Strona pod spodem się nie przewija.
  useEffect(() => {
    const box = list.current;
    const row = box?.children[active];
    if (!open || !box || !(row instanceof HTMLElement)) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
  }, [open, active]);

  const show = (at = chosen) => {
    setActive(Math.max(0, at));
    setOpen(true);
    // Safari nie przenosi fokusu na kliknięty przycisk, a bez niego nie działałyby strzałki.
    button.current?.focus({ preventScroll: true });
  };
  const choose = (i: number) => {
    setOpen(false);
    const next = options[i];
    if (next && next.value !== value) onChange(next.value);
  };

  const find = (key: string) => {
    const now = Date.now();
    const text = (now - typed.current.at < TYPING_MS ? typed.current.text : "") + plain(key);
    typed.current = { text, at: now };
    // Ta sama litera kilka razy przechodzi po kolejnych nazwach na tę literę.
    const same = [...text].every((c) => c === text[0]);
    const word = same ? text[0] : text;
    const from = (open ? active : Math.max(0, chosen)) + (same ? 1 : 0);
    const order = options.map((_, i) => (i + from) % options.length);
    const hit = order.find((i) => plain(options[i].label).startsWith(word));
    if (hit !== undefined) show(hit);
  };

  function onKeyDown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey) return;
    const last = options.length - 1;
    const go = (i: number) => {
      e.preventDefault();
      if (open) setActive(Math.min(last, Math.max(0, i)));
      else show();
    };
    if (e.key === "ArrowDown") go(active + 1);
    else if (e.key === "ArrowUp") go(active - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(last);
    else if (e.key === "Escape" && open) {
      // Esc zamyka tylko listę, a nie formularz albo okno, w którym ona stoi.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab" && open) choose(active);
    else if (e.key.length === 1 && e.key !== " " && !e.altKey) {
      e.preventDefault();
      find(e.key);
    }
    // Enter i spacja klikają w przycisk, więc obsługuje je onClick.
  }

  return (
    <span ref={root} className="contents">
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        className={`select ${className}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        // Kliknięcie z klawiatury ma detail = 0: przy otwartej liście wybiera wskazaną pozycję.
        onClick={(e) => (!open ? show() : e.detail === 0 ? choose(active) : close())}
        onKeyDown={onKeyDown}
      >
        <span className={chosen < 0 ? "select-text select-empty" : "select-text"}>{options[chosen]?.label ?? placeholder}</span>
        <svg viewBox="0 0 20 20" className="select-arrow" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4.5 7.5 10 13l5.5-5.5" />
        </svg>
      </button>
      {open && (
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label ?? "Do wyboru"}
          popover="manual"
          className="menu options"
          // Fokus zostaje na przycisku, a wskazaną pozycję podaje aria-activedescendant.
          onMouseDown={(e) => e.preventDefault()}
        >
          {options.map((o, i) => (
            <div
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === chosen}
              className="option"
              data-active={i === active || undefined}
              onPointerMove={() => i !== active && setActive(i)}
              onClick={() => choose(i)}
            >
              <span className="option-label">{o.label}</span>
              {o.hint && <span className="option-hint">{o.hint}</span>}
            </div>
          ))}
        </div>
      )}
    </span>
  );
}
