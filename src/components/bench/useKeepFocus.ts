"use client";

import { useEffect, useRef, type FocusEvent } from "react";
import { focusOn } from "./focus";

/**
 * Fokus klawiatury nie ginie: gdy przycisk, na którym stał, znika (anulowanie, cofnięcie, „Zostaw tę scenę”),
 * przechodzi na pierwszy pasujący element z `fallback` w tym samym fragmencie ekranu.
 */
export function useKeepFocus<T extends HTMLElement>(fallback: string) {
  const root = useRef<T>(null);
  const last = useRef<Element | null>(null);

  useEffect(() => {
    if (!last.current || last.current.isConnected || document.activeElement !== document.body) return;
    // Gdy zniknął nagłówek (np. przyszła scena od AI), zostajemy na nagłówku, a nie na przycisku.
    const order = last.current instanceof HTMLButtonElement ? fallback : "header, [data-head]";
    for (const selector of order.split(",")) {
      const el = root.current?.querySelector<HTMLElement>(selector.trim());
      if (el) {
        last.current = el;
        focusOn(el);
        return;
      }
    }
  });

  return { ref: root, onFocus: (e: FocusEvent<T>) => void (last.current = e.target) };
}
