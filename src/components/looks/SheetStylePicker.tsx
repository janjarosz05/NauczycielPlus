"use client";

import { useId } from "react";
import { SHEET_STYLES, sheetStyleOf, type SheetStyle, type SheetStyleId } from "@/lib/export/sheetStyle";

const GRID_BG = {
  backgroundImage:
    "linear-gradient(to right, #9a9a9a 1px, transparent 1px), linear-gradient(to bottom, #9a9a9a 1px, transparent 1px)",
  backgroundSize: "5px 5px",
};

/** Miniatura kartki: dwa zadania z miejscem na odpowiedź, narysowane tak jak w danym stylu. */
function Page({ style }: { style: SheetStyle }) {
  const bar = Math.max(2, Math.round(style.fontSize / 4));
  const lines = style.id === "oszczedny" ? 2 : 3;
  const task = (key: number) => (
    <span
      key={key}
      className={`block ${style.frame ? "border border-neutral-600 p-[3px]" : ""}`}
      style={{ marginTop: style.id === "oszczedny" ? 3 : 5 }}
    >
      <span className="block rounded-sm bg-neutral-700" style={{ height: bar, width: "55%" }} />
      {style.answer === "grid" ? (
        <span className="mt-[3px] block h-[16px] border-r border-b border-neutral-400" style={GRID_BG} />
      ) : (
        Array.from({ length: lines }, (_, i) => (
          <span
            key={i}
            className="block border-b border-dotted border-neutral-500"
            style={{ height: Math.round(style.lineGap / 5) }}
          />
        ))
      )}
    </span>
  );
  return (
    <span
      className="block h-[84px] w-[60px] shrink-0 overflow-hidden rounded-sm border border-border bg-white"
      style={{ padding: style.margin / 8 }}
      aria-hidden
    >
      <span className="block rounded-sm bg-neutral-800" style={{ height: bar + 1, width: "70%" }} />
      {[0, 1, 2].map(task)}
    </span>
  );
}

interface Props {
  label: string;
  value: SheetStyleId;
  onChange: (id: SheetStyleId) => void;
  note?: string;
}

/** Wybór stylu wydruku klasówki: miniatura kartki, nazwa i jedno zdanie opisu. */
export function SheetStylePicker({ label, value, onChange, note }: Props) {
  const name = useId();
  const selected = sheetStyleOf(value);
  return (
    <fieldset className="space-y-2" data-testid="sheet-style-picker">
      <legend className="text-sm font-medium">{label}</legend>
      {note && <p className="text-sm text-muted">{note}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {SHEET_STYLES.map((s) => (
          <label
            key={s.id}
            className="flex cursor-pointer items-start gap-3 rounded-md border border-border bg-card p-2 text-sm has-checked:border-accent has-checked:ring-1 has-checked:ring-accent has-focus-visible:ring-2 has-focus-visible:ring-accent"
            data-style-option={s.id}
          >
            {/* Nazwą pola jest sama nazwa stylu, a zdanie opisu jest jego opisem (czytnik ekranu czyta je po nazwie). */}
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={s.id}
              aria-label={s.name}
              aria-describedby={`${name}-${s.id}`}
              checked={s.id === selected.id}
              onChange={() => onChange(s.id)}
            />
            <Page style={s} />
            <span>
              <span className="block font-medium">{s.name}</span>
              <span className="block text-muted" id={`${name}-${s.id}`}>
                {s.hint}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
