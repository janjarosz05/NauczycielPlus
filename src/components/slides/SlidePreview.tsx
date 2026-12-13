"use client";

import { useTheme } from "@/components/looks/ThemeContext";
import { CSS_FONT } from "@/lib/themes";

/**
 * Miniatura slajdu 16:9, wyglądająca jak slajd w pliku PPTX, w motywie edytowanej prezentacji.
 * Rozmiary tekstu są liczone od szerokości miniatury (jednostki cqw), więc proporcje się zgadzają.
 */
export function SlidePreview({
  title,
  bullets = [],
  subtitle,
  cover = false,
  muted = false,
}: {
  title: string;
  bullets?: string[];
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
  return (
    <div className={`@container w-full ${muted ? "opacity-60" : ""}`} data-testid="slide-preview" data-theme={theme.id}>
      <div
        className="relative aspect-video w-full overflow-hidden rounded-md border border-border shadow-sm"
        style={{ background: c.paper, color: c.ink, fontFamily }}
      >
        {theme.deco === "stripe" && <div className="absolute inset-x-0 top-0 h-[1.6%]" style={{ background: c.accent }} />}
        {band && <div className="absolute inset-x-0 top-0 h-[20%]" style={{ background: c.accent }} />}
        {side && <div className="absolute inset-y-0 left-0 w-[2.25%]" style={{ background: c.accent }} />}
        <div className={`relative ${side ? "pl-[6.4%]" : "pl-[5%]"} pr-[5%]`}>
          <div
            className="flex items-center leading-tight font-bold"
            style={{
              fontSize: `${4.6 * k}cqw`,
              height: band ? "11.25cqw" : undefined,
              paddingTop: band ? 0 : "4cqw",
              color: band ? c.onAccent : side ? c.accent : c.ink,
            }}
          >
            {title || "(bez tytułu)"}
          </div>
          {side && <div className="mt-[1.2%] h-[0.5cqw] w-[10%]" style={{ background: c.highlight }} />}
          <ul className="mt-[3%] list-disc space-y-[1.2%] pl-[4%] leading-snug" style={{ fontSize: `${3.3 * k}cqw` }}>
            {bullets
              .filter((b) => b.trim())
              .map((b, i) => (
                <li key={i}>{b}</li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
