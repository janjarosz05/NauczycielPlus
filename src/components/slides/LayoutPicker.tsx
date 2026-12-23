"use client";

import { useId } from "react";
import { LAYOUTS } from "@/lib/presentations/layouts";
import type { SlideLayout } from "@/lib/types";

/** Mały rysunek układu, żeby nazwa nie musiała tłumaczyć wszystkiego. */
const ICONS: Record<SlideLayout, React.ReactNode> = {
  punkty: (
    <>
      {[7, 13, 19].map((y) => (
        <g key={y}>
          <circle cx="6" cy={y} r="1.6" fill="currentColor" stroke="none" />
          <path d={`M11 ${y}h${y === 13 ? 14 : 19}`} />
        </g>
      ))}
    </>
  ),
  "os-czasu": (
    <>
      <path d="M2 13h32m-3-3 3 3-3 3M6 13V5m8 8v8m8-8V5" />
      {[6, 14, 22].map((x) => (
        <circle key={x} cx={x} cy="13" r="2.2" fill="currentColor" stroke="none" />
      ))}
    </>
  ),
  schemat: <path d="M3 9h9v8H3zM24 9h9v8h-9zM14 13h7m-3-3 3 3-3 3" />,
  porownanie: <path d="M4 5h28v16H4zM18 5v16M4 10h28" />,
  cytat: <path d="M5 14c0-4 1.5-6 4-8M5 14h5v5H5zM15 14c0-4 1.5-6 4-8M15 14h5v5h-5zM25 18h7" />,
  pytanie: <path d="M4 6h28M4 13h12v7H4zM20 13h12v7H20z" />,
};

/** Wybór układu slajdu: rysunek i nazwa. Zdanie pod spodem mówi, do czego nadaje się wybrany. */
export function LayoutPicker({ value, onChange }: { value: SlideLayout; onChange: (layout: SlideLayout) => void }) {
  const name = useId();
  return (
    <fieldset className="space-y-1.5" data-testid="layout-picker">
      <legend className="mb-1 font-bold">Układ slajdu</legend>
      <div className="grid grid-cols-2 gap-1.5">
        {LAYOUTS.map((l) => (
          <label
            key={l.layout}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-2 py-1.5 text-sm leading-tight has-checked:border-accent has-checked:bg-accent-soft has-checked:ring-1 has-checked:ring-accent has-focus-visible:ring-2 has-focus-visible:ring-accent"
            data-layout-option={l.layout}
          >
            <input type="radio" className="sr-only" name={name} checked={value === l.layout} onChange={() => onChange(l.layout)} />
            <svg viewBox="0 0 36 26" className="h-6 w-8 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
              {ICONS[l.layout]}
            </svg>
            {l.label}
          </label>
        ))}
      </div>
      <p className="text-sm text-muted">{LAYOUTS.find((l) => l.layout === value)?.hint}</p>
    </fieldset>
  );
}
