"use client";

import { useEffect, type RefObject } from "react";

/**
 * Zamyka wysuwane menu po kliknięciu obok, po wyjściu klawiszem Tab i po Esc
 * (wtedy fokus wraca na przycisk, który je otworzył).
 */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: (refocus: boolean) => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const onLeave = (e: FocusEvent) => {
      if (e.relatedTarget instanceof Node && !ref.current?.contains(e.relatedTarget)) close(false);
    };
    const box = ref.current;
    box?.addEventListener("focusout", onLeave);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      box?.removeEventListener("focusout", onLeave);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}
