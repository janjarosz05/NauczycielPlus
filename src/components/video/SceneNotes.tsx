"use client";

import { AutoFixNote } from "@/components/AutoFixNote";
import { Fold } from "@/components/Fold";
import { TruthBox } from "@/components/TruthBox";
import { codeNumber, type ParseResult } from "@/lib/animation/code";
import { readingTempo, tempoText } from "@/lib/animation/reading";
import { SCENE_KINDS } from "@/lib/animation/scene";
import { checkScene, countChecks } from "@/lib/animation/truth";
import type { SceneProposal, StoryboardDraft, StoryboardItem } from "@/lib/types";
import { ReadingTempo } from "./ReadingTempo";

/** Co zmieniło się w punkcie scenariusza od czasu, gdy AI pisało scenę. */
function staleChanges(was: StoryboardDraft, now: StoryboardDraft): string {
  const changes: string[] = [];
  if (was.title.trim() !== now.title.trim()) changes.push(`tytuł „${was.title.trim()}”`);
  if (was.kind !== now.kind) changes.push(`rodzaj „${SCENE_KINDS[was.kind].label}”`);
  const goal = was.goal.trim() !== now.goal.trim();
  if (!changes.length) return "Zmienił się cel sceny.";
  return `Było: ${changes.join(", ")}.${goal ? " Zmienił się też cel sceny." : ""}`;
}

/** Wynik kontroli sceny: od niego zależy, co widać i czy przycisk mówi „mimo uwag”. */
export function inspect(scene: SceneProposal, parsed: ParseResult) {
  const spec = parsed.ok ? parsed.scene : null;
  // O treści sceny ze slajdu nauczyciel zdecydował już na slajdzie, więc tu zostają tylko pewne błędy.
  const settled = !!scene.fromSlide && scene.decision === "accepted";
  const checks = (spec ? checkScene(spec) : []).filter((c) => !settled || c.status === "problem");
  const tempo = spec ? readingTempo(spec) : null;
  // Uwagi strażnika i za szybkie tempo czytania niczego nie blokują, ale przycisk mówi wprost, że akceptujesz mimo nich.
  const notes = countChecks(checks).problem + (tempo?.tooFast ? 1 : 0);
  return { spec, checks, tempo, notes };
}

interface Props {
  item: StoryboardItem;
  scene: SceneProposal;
  parsed: ParseResult;
  stale: boolean;
  onKeep: () => void;
  onRenew: () => void;
  onRevert: () => void;
}

/** Wszystko, co pomaga zdecydować o scenie: ostrzeżenia, kontrola, a na końcu tekst sceny (zwinięty). */
export function SceneNotes({ item, scene, parsed, stale, onKeep, onRenew, onRevert }: Props) {
  const { spec, checks, tempo } = inspect(scene, parsed);
  const kept = scene.decision === "accepted" || scene.decision === "edited";

  return (
    <>
      {!parsed.ok && (
        <div className="space-y-1 rounded-xl border-2 border-danger p-3 text-danger">
          <p className="font-bold">W tekście sceny są błędy. Popraw je, a scena się pokaże.</p>
          {parsed.errors.map((e, i) => (
            <p key={i}>
              {e.line ? `Linia ${e.line}: ` : ""}
              {e.message}
            </p>
          ))}
        </div>
      )}
      {stale && scene.forItem && (
        <div className="space-y-2 rounded-xl border-2 border-warn p-3" data-testid="stale-notice">
          <p className="text-warn">
            Scenariusz tej sceny zmienił się, odkąd {scene.fromSlide ? "powstała ze slajdu" : "AI ją przygotowało"}. {staleChanges(scene.forItem, item)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={onKeep}>
              Zostaw tę scenę
            </button>
            <button type="button" className="btn" onClick={onRenew}>
              Poproś AI o nową wersję
            </button>
          </div>
        </div>
      )}
      {spec && (
        <p className="text-muted">
          Czas: {codeNumber(spec.duration)} s{tempo && !tempo.tooFast && ` · tempo czytania: ${tempoText(tempo.perSecond)}`}
          {spec.kind !== item.kind && ` · rodzaj w tekście sceny: ${SCENE_KINDS[spec.kind].label.toLowerCase()}`}
        </p>
      )}
      {spec && <ReadingTempo scene={spec} />}
      {spec && spec.kind !== item.kind && !stale && (
        <p className="text-warn">
          W scenariuszu ta scena to „{SCENE_KINDS[item.kind].label}”. Jeśli chcesz taki rodzaj, odrzuć tę propozycję, a AI
          napisze nową.
        </p>
      )}
      {scene.autoFix && scene.decision !== "edited" && <AutoFixNote report={scene.autoFix} />}
      <TruthBox checks={checks} />
      {!kept && scene.draft.rationale && (
        <details className="text-muted">
          <summary className="film-summary">{scene.fromSlide ? "Skąd ta scena?" : "Dlaczego AI to proponuje?"}</summary>
          <p>{scene.draft.rationale}</p>
        </details>
      )}
      <Fold title="Tekst sceny" hint="zapis, z którego powstaje animacja" testId="scene-code-fold">
        <pre className="film-code" data-testid="scene-code">
          {scene.draft.code}
        </pre>
        {scene.decision === "edited" && (
          <details>
            <summary className="film-summary text-muted">
              {scene.fromSlide ? "Pokaż wersję ze slajdu" : "Pokaż wersję zaproponowaną przez AI"}
            </summary>
            <pre className="film-code mt-2 text-muted">{scene.original.code}</pre>
            <button type="button" className="btn mt-2" onClick={onRevert}>
              {scene.fromSlide ? "Wróć do wersji ze slajdu" : "Wróć do wersji AI"}
            </button>
          </details>
        )}
      </Fold>
    </>
  );
}
