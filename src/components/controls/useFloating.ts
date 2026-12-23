"use client";

import { useLayoutEffect, type RefObject } from "react";
import { placeNear } from "@/lib/place";

/** Kładzie element przy przycisku: nie węższy od niego i zawsze w oknie. */
function put(anchor: HTMLElement, el: HTMLElement) {
  const a = anchor.getBoundingClientRect();
  const view = { width: window.innerWidth, height: window.innerHeight };
  el.style.minWidth = `${Math.min(a.width, view.width - 16)}px`;
  // scrollHeight nie liczy ramki, a wysokość ograniczona wcześniej nie może zaniżyć pomiaru.
  const p = placeNear(a, { width: el.offsetWidth, height: el.scrollHeight + el.offsetHeight - el.clientHeight }, view);
  el.style.top = `${p.top}px`;
  el.style.left = `${p.left}px`;
  el.style.maxHeight = `${p.maxHeight}px`;
}

/**
 * Trzyma wysunięty element przy jego przycisku. Element z atrybutem `popover` trafia na wierzch strony,
 * więc nie ucina go przewijany panel, a otwarty edytor slajdu go nie zasłania.
 */
export function useFloating(anchor: RefObject<HTMLElement | null>, box: RefObject<HTMLElement | null>, open: boolean) {
  useLayoutEffect(() => {
    const el = box.current;
    const by = anchor.current;
    if (!open || !el || !by) return;
    // Przeglądarka bez `popover` pokaże element zwyczajnie, na stałej pozycji (position: fixed).
    el.showPopover?.();
    put(by, el);
    const again = (e: Event) => {
      if (!(e.target instanceof Node) || !el.contains(e.target)) put(by, el);
    };
    window.addEventListener("scroll", again, true);
    window.addEventListener("resize", again);
    return () => {
      window.removeEventListener("scroll", again, true);
      window.removeEventListener("resize", again);
    };
  }, [anchor, box, open]);
}
