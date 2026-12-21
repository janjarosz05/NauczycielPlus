"use client";

import { useTheme } from "@/components/looks/ThemeContext";
import { readSlide } from "@/lib/presentations/layouts";
import { LINE, POINT_GAP, POINT_INDENT, pointsBox, slideShapes, titleBox, type Area } from "@/lib/presentations/shapes";
import { CSS_FONT } from "@/lib/themes";
import type { SlideLayout } from "@/lib/types";
import { inch, pt, SlideShapes } from "./SlideShapes";

/** Miejsce na slajdzie w calach (i rozmiar liter w punktach) zamienione na styl podglądu. */
const place = (a: Area & { size?: number }) => ({
  left: inch(a.x),
  top: inch(a.y),
  width: inch(a.w),
  height: inch(a.h),
  ...(a.size ? { fontSize: pt(a.size) } : {}),
});

/**
 * Podgląd slajdu 16:9 w motywie edytowanej prezentacji: te same miejsca i rozmiary liter co w pliku PPTX
 * (liczy je presentations/shapes.ts), tylko w jednostkach cqw, czyli w procentach szerokości podglądu.
 */
export function SlidePreview({
  title,
  bullets = [],
  layout,
  subtitle,
  cover = false,
  muted = false,
}: {
  title: string;
  bullets?: string[];
  /** Układ treści. Brak: zwykłe punkty. */
  layout?: SlideLayout;
  subtitle?: string;
  cover?: boolean;
  muted?: boolean;
}) {
  const theme = useTheme();
  const c = theme.colors;
  const fontFamily = CSS_FONT[theme.font];
  // Calibri jest wąski, pozostałe kroje są szersze: tak samo jak w PPTX dostają trochę mniejsze litery.
  const k = theme.font === "sans" ? 1 : 0.92;

  if (cover) {
    return (
      <div className="@container w-full" data-testid="slide-preview" data-theme={theme.id}>
        <div
          className="flex aspect-video w-full flex-col justify-center rounded-md px-[6%] shadow-sm"
          style={{ background: c.cover, color: c.onCover, fontFamily }}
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

  const band = theme.deco === "band";
  const side = theme.deco === "side";
  const body = readSlide({ bullets, layout });
  const drawing = slideShapes({ bullets, layout }, theme);
  const head = titleBox(title, theme);
  return (
    <div
      className={`@container w-full ${muted ? "opacity-60" : ""}`}
      data-testid="slide-preview"
      data-theme={theme.id}
      data-layout={body.layout}
    >
      <div
        className="relative aspect-video w-full overflow-hidden rounded-md border border-border shadow-sm"
        style={{ background: c.paper, color: c.ink, fontFamily }}
      >
        {theme.deco === "stripe" && <div className="absolute inset-x-0 top-0 h-[1.6%]" style={{ background: c.accent }} />}
        {band && <div className="absolute inset-x-0 top-0 h-[20%]" style={{ background: c.accent }} />}
        {side && <div className="absolute inset-y-0 left-0 w-[2.25%]" style={{ background: c.accent }} />}
        <div
          className="absolute flex items-center font-bold"
          style={{ ...place(head), lineHeight: LINE, color: band ? c.onAccent : side ? c.accent : c.ink }}
        >
          {title || "(bez tytułu)"}
        </div>
        {/* Ten sam pasek co we wzorcu slajdu w pliku PPTX. */}
        {side && (
          <div className="absolute" style={{ ...place({ x: head.x, y: 1.5, w: 1.3, h: 0.07 }), background: c.highlight }} />
        )}
        {body.layout === "punkty" && (
          <ul className="absolute list-disc" style={{ ...place(pointsBox(body.items, theme)), lineHeight: LINE, paddingLeft: pt(POINT_INDENT) }}>
            {body.items.map((b, i) => (
              <li key={i} style={{ marginBottom: pt(POINT_GAP) }}>
                {b}
              </li>
            ))}
          </ul>
        )}
        {drawing && <SlideShapes shapes={drawing.shapes} />}
      </div>
    </div>
  );
}
