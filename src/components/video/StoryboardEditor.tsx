"use client";

import { SCENE_KIND_LIST, SCENE_KINDS, type SceneKind } from "@/lib/animation/scene";
import type { StoryboardDraft, StoryboardItem } from "@/lib/types";
import { itemOrigin } from "@/lib/videos/ops";

const ORIGIN = {
  ai: "z AI",
  edited: "z AI, poprawiona",
  teacher: "Twoja scena",
} as const;

interface Props {
  storyboard: StoryboardItem[];
  onUpdate: (id: string, patch: Partial<StoryboardDraft>) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

/** Scenariusz do ułożenia przez nauczyciela: rodzaj sceny, tytuł, cel i kolejność. */
export function StoryboardEditor({ storyboard, onUpdate, onMove, onRemove, onAdd }: Props) {
  return (
    <div className="space-y-2">
      <ol className="space-y-2">
        {storyboard.map((o, i) => (
          <li key={o.id} className="rounded-lg border border-border bg-card p-3" data-testid="storyboard-item">
            <div className="mb-1 flex items-center justify-between text-xs text-muted">
              <span>Scena {i + 1}</span>
              <span>{ORIGIN[itemOrigin(o)]}</span>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap gap-2">
                  <div className="w-full sm:w-52">
                    <select
                      className="input"
                      aria-label={`Rodzaj sceny ${i + 1}`}
                      value={o.kind}
                      onChange={(e) => onUpdate(o.id, { kind: e.target.value as SceneKind })}
                    >
                      {SCENE_KIND_LIST.map((k) => (
                        <option key={k.kind} value={k.kind}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-48 flex-1">
                    <input
                      className="input font-medium"
                      aria-label={`Tytuł sceny ${i + 1}`}
                      placeholder="Tytuł sceny"
                      value={o.title}
                      onChange={(e) => onUpdate(o.id, { title: e.target.value })}
                    />
                  </div>
                </div>
                <input
                  className="input"
                  aria-label={`Cel sceny ${i + 1}`}
                  placeholder="Cel: co uczeń ma zrozumieć po tej scenie"
                  value={o.goal}
                  onChange={(e) => onUpdate(o.id, { goal: e.target.value })}
                />
                <p className="text-xs text-muted">{SCENE_KINDS[o.kind].description}</p>
              </div>
              <div className="flex gap-1">
                <button className="btn" aria-label="Przesuń wyżej" disabled={i === 0} onClick={() => onMove(o.id, -1)}>
                  ↑
                </button>
                <button
                  className="btn"
                  aria-label="Przesuń niżej"
                  disabled={i === storyboard.length - 1}
                  onClick={() => onMove(o.id, 1)}
                >
                  ↓
                </button>
                <button className="btn" aria-label="Usuń scenę" onClick={() => onRemove(o.id)}>
                  ✗
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <button className="btn" onClick={onAdd}>
        + Dodaj własną scenę
      </button>
    </div>
  );
}
