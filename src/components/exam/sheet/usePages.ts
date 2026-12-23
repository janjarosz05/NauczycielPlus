"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { A4, layoutPreview, writingHeight, type Block, type Pages } from "@/lib/export/preview";
import { tightenStyle, type SheetStyle } from "@/lib/export/sheetStyle";

/** Co wiadomo o bloku, zanim zmierzy go przeglądarka. */
export type Slot = Omit<Block, "text">;

/**
 * Dzieli bloki kartki na strony. Bloki są już narysowane, więc mierzymy je na ekranie i przeliczamy na punkty
 * wydruku, a o podziale decyduje ta sama reguła co w pliku PDF (lib/export/preview.ts).
 */
export function usePages(slots: readonly Slot[], style: SheetStyle, tighten: boolean) {
  const root = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Pages & { level: number }>({ starts: [0], lastPageFill: 0, level: 0 });
  const shown = tighten ? tightenStyle(style, layout.level) : style;

  const measure = useCallback(() => {
    const page = root.current?.querySelector<HTMLElement>("[data-page]");
    // Na telefonie kartka bywa schowana: wtedy nie ma czego mierzyć i zostaje poprzedni podział.
    if (!page?.clientWidth) return;
    const unit = page.clientWidth / A4.width;
    const heights = Array.from(root.current!.querySelectorAll<HTMLElement>("[data-block]"), (el) => el.offsetHeight / unit);
    const blocks = slots.map((s, i) => ({ ...s, text: (heights[i] ?? 0) - writingHeight(s.task, shown) }));
    const next = layoutPreview(blocks, style, tighten);
    setLayout((now) => (now.level === next.level && now.starts.join() === next.starts.join() ? now : next));
  }, [slots, shown, style, tighten]);

  useLayoutEffect(measure);

  // Krój arkusza dogrywa się później, a na telefonie kartka pojawia się dopiero po przełączeniu.
  useEffect(() => {
    void document.fonts?.ready.then(measure);
    const el = root.current;
    if (!el) return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [measure]);

  return { root, starts: layout.starts, style: shown };
}
