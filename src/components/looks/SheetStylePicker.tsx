"use client";

import { useId, useState } from "react";
import { SHEET_STYLES, sheetStyleOf, type SheetStyle, type SheetStyleId } from "@/lib/export/sheetStyle";

const GRID_BG = {
  backgroundImage:
    "linear-gradient(to right, #9a9a9a 1px, transparent 1px), linear-gradient(to bottom, #9a9a9a 1px, transparent 1px)",
  backgroundSize: "5px 5px",
};

/** Miniatura kartki: dwa zadania z miejscem na odpowiedź, narysowane tak jak w danym stylu. */
function Page({ style }: { style: SheetStyle }) {
  const bar = Math.max(2, Math.round(style.fontSize / 3));
  const lines = style.id === "oszczedny" ? 2 : 3;
  const task = (key: number) => (
    <span
      key={key}
      className={`block ${style.frame ? "border border-neutral-600 p-[3px]" : ""}`}
      style={{ marginTop: style.id === "oszczedny" ? 4 : 7 }}
    >
      <span className="block rounded-sm bg-neutral-700" style={{ height: bar, width: "55%" }} />
      {style.answer === "grid" ? (
        <span className="mt-[3px] block h-[21px] border-r border-b border-neutral-400" style={GRID_BG} />
      ) : (
        Array.from({ length: lines }, (_, i) => (
          <span
            key={i}
            className="block border-b border-dotted border-neutral-500"
            style={{ height: Math.round(style.lineGap / 4) }}
          />
        ))
      )}
    </span>
  );
  return (
    <span
      className="block h-[108px] w-[78px] overflow-hidden rounded-sm border border-neutral-300 bg-white"
      style={{ padding: style.margin / 6 }}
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

/** Wybór stylu wydruku klasówki: miniatura kartki i nazwa, a pod spodem opis wskazywanego albo wybranego. */
export function SheetStylePicker({ label, value, onChange, note }: Props) {
  const name = useId();
  const selected = sheetStyleOf(value);
  const [pointed, setPointed] = useState<SheetStyle | null>(null);
  const described = pointed ?? selected;
  return (
    <fieldset className="looks" data-testid="sheet-style-picker">
      <legend>{label}</legend>
      {note && <p className="looks-note">{note}</p>}
      <div className="style-grid">
        {SHEET_STYLES.map((s) => (
          <label
            key={s.id}
            className="pick"
            data-style-option={s.id}
            onPointerEnter={() => setPointed(s)}
            onPointerLeave={() => setPointed(null)}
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
            <span className="pick-face pick-page">
              <Page style={s} />
            </span>
            <span className="pick-name">{s.name}</span>
            <span className="sr-only" id={`${name}-${s.id}`}>
              {s.hint}
            </span>
          </label>
        ))}
      </div>
      <p className="looks-hint" aria-hidden>
        <strong>{described.name}.</strong> {described.hint}
      </p>
    </fieldset>
  );
}
