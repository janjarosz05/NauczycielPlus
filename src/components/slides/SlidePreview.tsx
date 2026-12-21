"use client";

import { useMemo } from "react";
import { useTheme } from "@/components/looks/ThemeContext";
import { readSlide } from "@/lib/presentations/layouts";
import { drawSlide } from "@/lib/presentations/shapes";
import { CSS_FONT } from "@/lib/themes";
import type { SlideDraft } from "@/lib/types";
import { SlideSurface } from "./SlideSurface";

/**
 * Podgląd slajdu 16:9 w motywie edytowanej prezentacji: te same miejsca i rozmiary liter co w pliku PPTX
 * (liczy je presentations/shapes.ts), tylko w jednostkach cqw, czyli w procentach szerokości podglądu.
 */
export function SlidePreview({ draft, muted = false }: { draft: Omit<SlideDraft, "notes" | "rationale">; muted?: boolean }) {
  const theme = useTheme();
  const { drawing, layout } = useMemo(() => {
    const body = readSlide(draft);
    return { drawing: drawSlide({ ...draft, title: draft.title || "(bez tytułu)", body }, theme), layout: body.layout };
  }, [draft, theme]);
  return (
    <div className={`@container w-full ${muted ? "opacity-60" : ""}`} data-testid="slide-preview" data-theme={theme.id} data-layout={layout}>
      <SlideSurface drawing={drawing} theme={theme} />
    </div>
  );
}

/** Podgląd slajdu tytułowego. */
export function CoverPreview({ title, subtitle }: { title: string; subtitle?: string }) {
  const theme = useTheme();
  const c = theme.colors;
  // Calibri jest wąski, pozostałe kroje są szersze: tak samo jak w PPTX dostają trochę mniejsze litery.
  const k = theme.font === "sans" ? 1 : 0.92;
  return (
    <div className="@container w-full" data-testid="slide-preview" data-theme={theme.id}>
      <div
        className="flex aspect-video w-full flex-col justify-center rounded-md px-[6%] shadow-sm"
        style={{ background: c.cover, color: c.onCover, fontFamily: CSS_FONT[theme.font] }}
      >
        <div className="leading-tight font-bold" style={{ fontSize: `${6 * k}cqw` }}>
          {title}
        </div>
        {theme.deco !== "stripe" && <div className="mt-[1.5%] h-[1.1%] w-[12%]" style={{ background: c.highlight }} />}
        {subtitle && (
          <div className="mt-[2%]" style={{ fontSize: `${3.4 * k}cqw`, color: c.onCoverSoft }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
