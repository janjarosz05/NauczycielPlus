"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Fold } from "@/components/Fold";
import { TruthBox } from "@/components/TruthBox";
import { parseScene } from "@/lib/animation/code";
import { readField, writeField, type SceneField } from "@/lib/animation/fields";
import { checkScene } from "@/lib/animation/truth";
import { CodeHelp } from "./CodeHelp";
import { focusOn } from "@/components/bench/focus";
import { ReadingTempo } from "./ReadingTempo";
import type { Draft } from "./useSceneDesk";

interface Props {
  draft: Draft;
  saveLabel: string;
  onChange: (code: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

/** To, co zmienia się najczęściej, ma zwykłe pola. Resztę nauczyciel pisze w całym tekście sceny. */
const FIELDS: { field: SceneField; label: string; box: string; inputMode?: "decimal" }[] = [
  { field: "tytul", label: "Tytuł sceny", box: "min-w-56 flex-1" },
  { field: "czas", label: "Czas (s)", box: "w-24", inputMode: "decimal" },
];

/** Poprawianie sceny: proste pola, błędy po polsku i zwinięty cały tekst. Podgląd na żywo gra obok, na blacie. */
export function SceneCodeEditor({ draft, saveLabel, onChange, onSave, onCancel }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const parsed = useMemo(() => parseScene(draft.code), [draft.code]);
  const lines = draft.code.split("\n").length;
  const fields = FIELDS.map((f) => ({ ...f, value: readField(draft.code, f.field) })).filter((f) => f.value !== null);

  // Na ekranie dotykowym fokus w polu wysuwałby klawiaturę, zanim nauczyciel cokolwiek wybierze.
  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    focusOn(touch ? root.current : (root.current?.querySelector<HTMLElement>("input, textarea") ?? root.current));
  }, []);

  return (
    <div ref={root} tabIndex={-1} className="space-y-3 outline-none">
      {fields.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {fields.map((f) => (
            <label key={f.field} className={`block font-bold ${f.box}`}>
              {f.label}
              <input
                autoComplete="off"
                className="input mt-1 font-normal"
                inputMode={f.inputMode}
                value={f.value ?? ""}
                onChange={(e) => onChange(writeField(draft.code, f.field, e.target.value))}
              />
            </label>
          ))}
        </div>
      )}
      {parsed.ok ? (
        <>
          <p className="text-ok">✓ Scena jest poprawna.</p>
          <ReadingTempo scene={parsed.scene} showOk />
          <TruthBox checks={checkScene(parsed.scene)} />
        </>
      ) : (
        <>
          <ul className="space-y-1 text-danger" aria-live="polite" data-testid="code-errors">
            {parsed.errors.map((e, i) => (
              <li key={i}>
                {e.line ? <strong>Linia {e.line}: </strong> : null}
                {e.message}
              </li>
            ))}
          </ul>
          {draft.good && <p className="text-sm text-muted">Podgląd pokazuje ostatnią poprawną wersję.</p>}
        </>
      )}
      <Fold
        title="Cały tekst sceny (dla zaawansowanych)"
        hint="treść, napisy i pozostałe ustawienia"
        open={!parsed.ok || fields.length === 0}
        testId="scene-text-fold"
      >
        <p>Zmieniaj słowa po dwukropku i po kresce „-”. Liczba w linii <strong>czas:</strong> to sekundy tej sceny.</p>
        <label htmlFor={id} className="block font-bold">
          Tekst sceny
        </label>
        <div className="film-text">
          <div aria-hidden className="select-none bg-background px-2 py-2 text-right font-mono text-sm leading-6 text-muted">
            {Array.from({ length: lines }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
          <textarea
            id={id}
            className="min-w-0 flex-1 resize-none bg-transparent px-3 py-2 font-mono text-sm leading-6 outline-none"
            rows={lines + 1}
            wrap="off"
            spellCheck={false}
            value={draft.code}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        <CodeHelp kind={parsed.ok ? parsed.scene.kind : draft.good?.kind} />
      </Fold>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!parsed.ok} onClick={onSave}>
          {saveLabel}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Anuluj
        </button>
      </div>
    </div>
  );
}
