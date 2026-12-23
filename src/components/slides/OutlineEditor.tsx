"use client";

import { useEffect, useRef } from "react";
import { outlineOrigin } from "@/lib/presentations/ops";
import type { OutlineDraft, OutlineItem } from "@/lib/types";

const ORIGIN = {
  ai: "z AI",
  edited: "z AI, poprawiony",
  teacher: "Twój punkt",
} as const;

interface Props {
  outline: OutlineItem[];
  /** Punkty, których slajd nauczyciel już zaakceptował: usunięcie punktu skasuje też tę decyzję. */
  kept: string[];
  onUpdate: (id: string, patch: Partial<OutlineDraft>) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

/** Pole rośnie z tekstem, żeby na telefonie tytuł nie był ucięty, ale to dalej jedna linia tekstu. */
const oneLine = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
  if (e.key === "Enter") e.preventDefault();
};

/** Punkty konspektu pisane wprost na kartce: tytuły, cele, kolejność. */
export function OutlineEditor({ outline, kept, onUpdate, onMove, onRemove, onAdd }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  /** Gdzie ma stanąć fokus po zmianie listy: wiersz i to, czego w nim szukać. */
  const wanted = useRef<{ row: number; selector: string } | null>(null);
  useEffect(() => {
    if (!wanted.current) return;
    const { row, selector } = wanted.current;
    wanted.current = null;
    const rows = list.current?.children;
    const target = rows?.[Math.min(row, rows.length - 1)]?.querySelector<HTMLElement>(selector) ?? add.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  });
  /** Po przesunięciu na sam brzeg strzałka gaśnie, więc fokus bierze druga. */
  const move = (i: number, id: string, direction: -1 | 1) => {
    const to = i + direction;
    const edge = to === 0 || to === outline.length - 1;
    wanted.current = { row: to, selector: `[data-move="${edge ? -direction : direction}"]` };
    onMove(id, direction);
  };

  return (
    <>
    <ol ref={list}>
      {outline.map((o, i) => (
        <li key={o.id} className="outline-row" data-testid="outline-item">
          <span className="outline-no" aria-hidden>
            {i + 2}.
          </span>
          <div className="min-w-0">
            <textarea
              rows={1}
              onKeyDown={oneLine}
              className="outline-input text-[1.1rem] font-bold"
              aria-label={`Tytuł slajdu ${i + 2}`}
              placeholder="Tytuł slajdu"
              value={o.title}
              onChange={(e) => onUpdate(o.id, { title: e.target.value.replace(/\n/g, " ") })}
            />
            <textarea
              rows={1}
              onKeyDown={oneLine}
              className="outline-input"
              aria-label={`Cel slajdu ${i + 2}`}
              placeholder="Cel: co uczniowie mają z niego wynieść"
              value={o.goal}
              onChange={(e) => onUpdate(o.id, { goal: e.target.value.replace(/\n/g, " ") })}
            />
            <p className="px-1.5 text-sm text-muted">
              {ORIGIN[outlineOrigin(o)]}
              {kept.includes(o.id) && " · ✓ slajd zaakceptowany"}
            </p>
          </div>
          <div className="outline-tools">
            <button type="button" className="btn btn-icon" aria-label="Przesuń wyżej" data-tip="Przesuń wyżej" data-move="-1" disabled={i === 0} onClick={() => move(i, o.id, -1)}>
              ↑
            </button>
            <button type="button" className="btn btn-icon" aria-label="Przesuń niżej" data-tip="Przesuń niżej" data-move="1" disabled={i === outline.length - 1} onClick={() => move(i, o.id, 1)}>
              ↓
            </button>
            <button type="button" className="btn btn-icon" aria-label="Usuń punkt"
              data-tip="Usuń punkt"
              data-remove
              onClick={() => {
                wanted.current = { row: i, selector: "[data-remove]" };
                onRemove(o.id);
              }}
            >
              ✕
            </button>
          </div>
        </li>
      ))}
    </ol>
    <button
      ref={add}
      type="button"
      className="btn mt-3"
      onClick={() => {
        wanted.current = { row: outline.length, selector: ".outline-input" };
        onAdd();
      }}
    >
      + Dodaj własny punkt
    </button>
    </>
  );
}
