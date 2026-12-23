"use client";

import { useEffect, useRef } from "react";
import { placeNear } from "@/lib/place";

/** Tyle kursor musi postać na przycisku, zanim pokaże się dymek. */
const WAIT_MS = 400;

/**
 * Jeden dymek na całą aplikację zamiast systemowych podpowiedzi. Element prosi o niego atrybutem `data-tip`,
 * a dymek pokazuje się po najechaniu myszą i przy fokusie z klawiatury.
 * To dodatek dla oka: nazwę dla czytnika ekranu element ma we własnym tekście albo w aria-label.
 */
export function Tips() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = box.current;
    if (!tip) return;
    let timer = 0;
    let owner: Element | null = null;
    const hide = () => {
      window.clearTimeout(timer);
      owner = null;
      tip.hidden = true;
    };
    const show = (el: Element) => {
      const text = el.getAttribute("data-tip");
      if (!text || !el.isConnected) return;
      tip.textContent = text;
      tip.hidden = false;
      // Ponowne otwarcie kładzie dymek na wierzchu, także nad otwartym edytorem slajdu.
      tip.hidePopover?.();
      tip.showPopover?.();
      const size = { width: tip.offsetWidth, height: tip.offsetHeight };
      const p = placeNear(el.getBoundingClientRect(), size, { width: window.innerWidth, height: window.innerHeight }, { prefer: "above", center: true });
      tip.style.top = `${p.top}px`;
      tip.style.left = `${p.left}px`;
    };
    const ask = (target: EventTarget | null, wait: number) => {
      const el = target instanceof Element ? target.closest("[data-tip]") : null;
      if (el === owner) return;
      hide();
      if (!el) return;
      owner = el;
      timer = window.setTimeout(show, wait, el);
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "mouse") ask(e.target, WAIT_MS);
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(":focus-visible")) ask(e.target, 0);
    };
    document.addEventListener("pointerover", onOver);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      hide();
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  return <div ref={box} className="tip" popover="manual" aria-hidden hidden />;
}
