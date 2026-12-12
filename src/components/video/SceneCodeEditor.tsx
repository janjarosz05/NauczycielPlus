"use client";

import { useId, useMemo, useState } from "react";
import { parseScene } from "@/lib/animation/code";
import { describeScene, type SceneSpec } from "@/lib/animation/scene";
import { checkScene } from "@/lib/animation/truth";
import { CodeHelp } from "./CodeHelp";
import { ReadingTempo } from "./ReadingTempo";
import { ScenePlayer } from "./ScenePlayer";
import { TruthBox } from "@/components/TruthBox";

interface Props {
  initial: string;
  saveLabel: string;
  onSave: (code: string) => void;
  onCancel: () => void;
}

/** Edytor kodu sceny: numery linii, błędy po polsku i podgląd na żywo obok. */
export function SceneCodeEditor({ initial, saveLabel, onSave, onCancel }: Props) {
  const id = useId();
  const [code, setCode] = useState(initial);
  const [lastGood, setLastGood] = useState<SceneSpec | null>(() => {
    const r = parseScene(initial);
    return r.ok ? r.scene : null;
  });
  const parsed = useMemo(() => parseScene(code), [code]);
  const lines = code.split("\n").length;

  function change(value: string) {
    setCode(value);
    const r = parseScene(value);
    if (r.ok) setLastGood(r.scene);
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <label htmlFor={id} className="block text-sm font-medium">
            Kod sceny
          </label>
          <div className="flex overflow-hidden rounded-md border border-border bg-card focus-within:border-accent">
            <div aria-hidden className="select-none bg-background px-2 py-2 text-right font-mono text-[13px] leading-6 text-muted">
              {Array.from({ length: lines }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              id={id}
              className="min-w-0 flex-1 resize-none bg-transparent px-3 py-2 font-mono text-[13px] leading-6 outline-none"
              rows={lines + 1}
              wrap="off"
              spellCheck={false}
              value={code}
              onChange={(e) => change(e.target.value)}
            />
          </div>
          {parsed.ok ? (
            <>
              <p className="text-sm text-accent">✓ Kod jest poprawny. Podgląd obok zmienia się razem z kodem.</p>
              <div className="space-y-2 text-sm">
                <ReadingTempo scene={parsed.scene} showOk />
                <TruthBox checks={checkScene(parsed.scene)} />
              </div>
            </>
          ) : (
            <ul className="space-y-1 text-sm text-red-600" aria-live="polite" data-testid="code-errors">
              {parsed.errors.map((e, i) => (
                <li key={i}>
                  {e.line ? <strong>Linia {e.line}: </strong> : null}
                  {e.message}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0 space-y-2">
          {lastGood ? (
            <ScenePlayer scenes={[lastGood]} label={describeScene(lastGood)} />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-md border border-dashed border-border p-4 text-center text-sm text-muted">
              Podgląd pojawi się, gdy kod będzie poprawny.
            </div>
          )}
          {!parsed.ok && lastGood && <p className="text-xs text-muted">Podgląd pokazuje ostatnią poprawną wersję.</p>}
          <CodeHelp kind={parsed.ok ? parsed.scene.kind : lastGood?.kind} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={!parsed.ok} onClick={() => onSave(code.trim())}>
          {saveLabel}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Anuluj
        </button>
      </div>
    </div>
  );
}
