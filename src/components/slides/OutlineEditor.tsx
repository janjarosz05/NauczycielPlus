"use client";

import { outlineOrigin } from "@/lib/presentations/ops";
import type { OutlineDraft, OutlineItem } from "@/lib/types";

const ORIGIN = {
  ai: "z AI",
  edited: "z AI, poprawiony",
  teacher: "Twój punkt",
} as const;

interface Props {
  outline: OutlineItem[];
  onUpdate: (id: string, patch: Partial<OutlineDraft>) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

/** Konspekt do ułożenia przez nauczyciela: tytuły, cele, kolejność. */
export function OutlineEditor({ outline, onUpdate, onMove, onRemove, onAdd }: Props) {
  return (
    <div className="space-y-2">
      <ol className="space-y-2">
        {outline.map((o, i) => (
          <li key={o.id} className="rounded-lg border border-border bg-card p-3" data-testid="outline-item">
            <div className="mb-1 flex items-center justify-between text-xs text-muted">
              <span>Slajd {i + 2}</span>
              <span>{ORIGIN[outlineOrigin(o)]}</span>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <input
                  className="input font-medium"
                  aria-label={`Tytuł slajdu ${i + 2}`}
                  placeholder="Tytuł slajdu"
                  value={o.title}
                  onChange={(e) => onUpdate(o.id, { title: e.target.value })}
                />
                <input
                  className="input"
                  aria-label={`Cel slajdu ${i + 2}`}
                  placeholder="Cel: co uczniowie mają wynieść z tego slajdu"
                  value={o.goal}
                  onChange={(e) => onUpdate(o.id, { goal: e.target.value })}
                />
              </div>
              <div className="flex gap-1">
                <button className="btn" aria-label="Przesuń wyżej" disabled={i === 0} onClick={() => onMove(o.id, -1)}>
                  ↑
                </button>
                <button
                  className="btn"
                  aria-label="Przesuń niżej"
                  disabled={i === outline.length - 1}
                  onClick={() => onMove(o.id, 1)}
                >
                  ↓
                </button>
                <button className="btn" aria-label="Usuń punkt" onClick={() => onRemove(o.id)}>
                  ✗
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <button className="btn" onClick={onAdd}>
        + Dodaj własny punkt
      </button>
    </div>
  );
}
