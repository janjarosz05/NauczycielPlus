"use client";

import { useEffect, useRef, useState } from "react";
import { SCENE_KIND_LIST, SCENE_KINDS, type SceneKind } from "@/lib/animation/scene";
import type { StoryboardDraft, StoryboardItem } from "@/lib/types";
import { itemOrigin } from "@/lib/videos/ops";
import { focusOn } from "@/components/bench/focus";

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
  const root = useRef<HTMLDivElement>(null);
  /** Gdzie ma stanąć fokus po przesunięciu, usunięciu albo dodaniu sceny. */
  const [want, setWant] = useState<{ at: number; control: string } | null>(null);
  useEffect(() => {
    if (!want) return;
    const row = root.current?.querySelectorAll("li")[want.at];
    const el = row?.querySelector<HTMLButtonElement>(want.control);
    // Na końcu listy strzałka się wyłącza, więc zostaje ta druga.
    focusOn(
      el?.disabled ? row?.querySelector<HTMLElement>(".film-tool:not(:disabled)") : (el ?? root.current?.querySelector("[data-add]")),
    );
  }, [want]);

  function move(i: number, id: string, by: -1 | 1) {
    onMove(id, by);
    setWant({ at: i + by, control: `[data-tool="${by}"]` });
  }

  return (
    <div ref={root}>
      <ol>
        {storyboard.map((o, i) => (
          <li key={o.id} className="film-line" data-testid="storyboard-item">
            <span className="film-no" aria-hidden>
              {i + 1}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2">
                {/* Tytuł i cel rosną z tekstem zamiast go ucinać, także na wąskim telefonie. */}
                <textarea
                  className="film-field field-sizing-content min-w-48 flex-1 resize-none py-1.5 text-lg font-bold"
                  rows={1}
                  aria-label={`Tytuł sceny ${i + 1}`}
                  placeholder="Tytuł sceny"
                  value={o.title}
                  onChange={(e) => onUpdate(o.id, { title: e.target.value.replace(/\n/g, " ") })}
                />
                <select
                  className="film-kind"
                  aria-label={`Rodzaj sceny ${i + 1}`}
                  title={SCENE_KINDS[o.kind].description}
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
              <textarea
                className="film-field field-sizing-content resize-none py-2"
                rows={1}
                aria-label={`Cel sceny ${i + 1}`}
                placeholder="Co uczeń ma zrozumieć po tej scenie"
                value={o.goal}
                onChange={(e) => onUpdate(o.id, { goal: e.target.value.replace(/\n/g, " ") })}
              />
              <div className="flex items-center justify-between gap-2 pl-2">
                <span className="text-sm text-muted">{ORIGIN[itemOrigin(o)]}</span>
                <div className="flex">
                  <button type="button" className="film-tool" aria-label="Przesuń wyżej" data-tool="-1" disabled={i === 0} onClick={() => move(i, o.id, -1)}>
                    ↑
                  </button>
                  <button
                    type="button"
                    className="film-tool"
                    aria-label="Przesuń niżej"
                    data-tool="1"
                    disabled={i === storyboard.length - 1}
                    onClick={() => move(i, o.id, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="film-tool"
                    aria-label="Usuń scenę"
                    onClick={() => {
                      onRemove(o.id);
                      setWant({ at: Math.min(i, storyboard.length - 2), control: '[aria-label="Usuń scenę"]' });
                    }}
                  >
                    ✗
                  </button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn mt-3"
        data-add
        onClick={() => {
          onAdd();
          setWant({ at: storyboard.length, control: "textarea" });
        }}
      >
        + Dodaj własną scenę
      </button>
    </div>
  );
}
