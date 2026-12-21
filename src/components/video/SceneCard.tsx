"use client";

import { useMemo, useState } from "react";
import { AiError } from "@/components/AiError";
import { AutoFixNote } from "@/components/AutoFixNote";
import { parseScene } from "@/lib/animation/code";
import { describeScene, SCENE_KINDS } from "@/lib/animation/scene";
import { codeNumber } from "@/lib/animation/code";
import { readingTempo, tempoText } from "@/lib/animation/reading";
import { checkScene, countChecks } from "@/lib/animation/truth";
import type { SceneDraft, SceneProposal, StoryboardDraft, StoryboardItem } from "@/lib/types";
import { SceneCodeEditor } from "./SceneCodeEditor";
import { ReadingTempo } from "./ReadingTempo";
import { ScenePlayer } from "./ScenePlayer";
import { TruthBox } from "@/components/TruthBox";

/** Co zmieniło się w punkcie scenariusza od czasu, gdy AI pisało scenę. */
function staleChanges(was: StoryboardDraft, now: StoryboardDraft): string {
  const changes: string[] = [];
  if (was.title.trim() !== now.title.trim()) changes.push(`tytuł „${was.title.trim()}”`);
  if (was.kind !== now.kind) changes.push(`rodzaj „${SCENE_KINDS[was.kind].label}”`);
  const goal = was.goal.trim() !== now.goal.trim();
  if (!changes.length) return "Zmienił się cel sceny.";
  return `Było: ${changes.join(", ")}.${goal ? " Zmienił się też cel sceny." : ""}`;
}

const BADGE = {
  pending: { label: "Czeka na Twoją decyzję", cls: "badge-wait" },
  accepted: { label: "W filmiku (z AI, zaakceptowana)", cls: "badge-kept" },
  edited: { label: "W filmiku (poprawiona przez Ciebie)", cls: "badge-kept" },
  rejected: { label: "Odrzucona", cls: "text-muted" },
} as const;

interface Props {
  no: number;
  item: StoryboardItem;
  scene?: SceneProposal;
  rejectedCount: number;
  generating: boolean;
  /** Automatyczna kontrola odesłała pierwszą wersję do AI i czekamy na poprawkę. */
  fixing?: boolean;
  onRequest: () => void;
  onAccept: () => void;
  onSaveEdit: (draft: SceneDraft) => void;
  onReject: (reason: string) => void;
  onUndo: () => void;
  onRevertToAi: () => void;
  /** Scenariusz punktu zmienił się po napisaniu sceny. */
  stale: boolean;
  /** Nauczyciel zostawia scenę mimo zmian. */
  onKeep: () => void;
  /** Błąd ostatniej próby zlecenia sceny AI. */
  error?: string;
}

/** Jedna scena filmiku (dla jednego punktu scenariusza): podgląd, kod i decyzje nauczyciela. */
export function SceneCard(props: Props) {
  const { no, item, scene, rejectedCount, generating, fixing, stale, error } = props;
  const [mode, setMode] = useState<"view" | "edit" | "reject">("view");
  const [reason, setReason] = useState("");
  const parsed = useMemo(() => (scene ? parseScene(scene.draft.code) : null), [scene]);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span>
        <strong className="text-sm">Scena {no}.</strong>{" "}
        <span className="text-muted">
          {SCENE_KINDS[item.kind].label}: {item.title}
        </span>
      </span>
      {scene && !generating && (
        <span className={BADGE[scene.decision].cls}>
          {scene.decision === "accepted" && scene.fromSlide ? `W filmiku (ze slajdu ${scene.fromSlide})` : BADGE[scene.decision].label}
        </span>
      )}
    </div>
  );

  if (generating) {
    return (
      <div className="space-y-2 rounded-lg border border-border bg-card p-4" data-testid="scene-card">
        {header}
        <div className="grid gap-4 md:grid-cols-2">
          <div
            className="flex aspect-video w-full items-center justify-center rounded-md border border-dashed border-border p-4 text-center text-sm text-muted"
            data-testid="scene-waiting"
          >
            {fixing
              ? "Automatyczna kontrola ma uwagi do pierwszej wersji. AI poprawia scenę…"
              : "AI pisze kod sceny…"}
          </div>
        </div>
      </div>
    );
  }

  if (!scene || !parsed) {
    return (
      <div className="space-y-2 rounded-lg border border-dashed border-border bg-card p-4" data-testid="scene-card">
        {header}
        <p className="text-sm text-muted">
          Ta scena nie ma jeszcze propozycji{rejectedCount > 0 ? ` (odrzucone propozycje: ${rejectedCount})` : ""}.
        </p>
        {error ? (
          <AiError message={error} onRetry={props.onRequest} />
        ) : (
          <button className="btn" onClick={props.onRequest}>
            Poproś AI o propozycję sceny
          </button>
        )}
      </div>
    );
  }

  const kept = scene.decision === "accepted" || scene.decision === "edited";
  const spec = parsed.ok ? parsed.scene : null;
  // O treści sceny ze slajdu nauczyciel zdecydował już na slajdzie, więc tu zostają tylko pewne błędy.
  const settled = !!scene.fromSlide && scene.decision === "accepted";
  const checks = (spec ? checkScene(spec) : []).filter((c) => !settled || c.status === "problem");
  const tempo = spec ? readingTempo(spec) : null;
  // Uwagi strażnika i za szybkie tempo czytania niczego nie blokują, ale przycisk mówi wprost, że akceptujesz mimo nich.
  const notes = countChecks(checks).problem + (tempo?.tooFast ? 1 : 0);

  if (mode === "edit") {
    return (
      <div className="space-y-3 rounded-lg border border-accent bg-card p-4" data-testid="scene-card">
        {header}
        <SceneCodeEditor
          initial={scene.draft.code}
          saveLabel={kept ? "Zapisz" : "Zapisz moją wersję"}
          onSave={(code) => {
            props.onSaveEdit({ ...scene.draft, code });
            setMode("view");
          }}
          onCancel={() => setMode("view")}
        />
      </div>
    );
  }

  return (
    <div
      className={`${kept ? "kept" : scene.decision === "pending" ? "proposal" : ""} space-y-3 rounded-lg border border-border bg-card p-4`}
      data-testid="scene-card"
    >
      {header}
      <div className="grid gap-4 md:grid-cols-2">
        {spec ? (
          <ScenePlayer scenes={[spec]} label={describeScene(spec)} />
        ) : (
          <div className="space-y-1 rounded-md border border-red-300 p-3 text-sm text-red-600">
            <p className="font-medium">Kod tej sceny ma błędy, więc nie da się jej pokazać:</p>
            {!parsed.ok &&
              parsed.errors.map((e, i) => (
                <p key={i}>
                  {e.line ? `Linia ${e.line}: ` : ""}
                  {e.message}
                </p>
              ))}
          </div>
        )}

        <div className="min-w-0 space-y-3 text-sm">
          {stale && scene.forItem && (
            <div className="space-y-2 rounded-md bg-background p-2 text-amber-700" data-testid="stale-notice">
              <p>
                Scenariusz tej sceny zmienił się, odkąd AI ją przygotowało. {staleChanges(scene.forItem, item)}
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={props.onKeep}>
                  Zostaw tę scenę
                </button>
                <button className="btn-primary" onClick={() => props.onReject("Scenariusz tej sceny się zmienił.")}>
                  Poproś AI o nową wersję
                </button>
              </div>
            </div>
          )}
          {spec && (
            <p className="text-muted">
              Czas: {codeNumber(spec.duration)} s{tempo && !tempo.tooFast && ` · tempo czytania: ${tempoText(tempo.perSecond)}`}
              {spec.kind !== item.kind && ` · rodzaj w kodzie: ${SCENE_KINDS[spec.kind].label.toLowerCase()}`}
            </p>
          )}
          {spec && <ReadingTempo scene={spec} />}
          {spec && spec.kind !== item.kind && !stale && (
            <p className="rounded-md bg-background p-2 text-amber-700">
              W scenariuszu ta scena to „{SCENE_KINDS[item.kind].label}”. Jeśli chcesz taki rodzaj, odrzuć tę propozycję,
              a AI napisze nową.
            </p>
          )}
          {scene.autoFix && scene.decision !== "edited" && <AutoFixNote report={scene.autoFix} />}
          <TruthBox checks={checks} />
          <details open={!kept && !scene.fromSlide} className="rounded-md bg-background p-2">
            <summary className="cursor-pointer text-muted">Kod sceny</summary>
            <pre className="mt-2 max-h-56 overflow-auto whitespace-pre font-mono text-xs leading-5" data-testid="scene-code">
              {scene.draft.code}
            </pre>
          </details>
          {!kept && scene.draft.rationale && (
            <details className="text-muted">
              <summary className="cursor-pointer">{scene.fromSlide ? "Skąd ta scena?" : "Dlaczego AI to proponuje?"}</summary>
              <p className="mt-1">{scene.draft.rationale}</p>
            </details>
          )}
          {scene.decision === "edited" && (
            <details className="rounded-md bg-background p-2">
              <summary className="cursor-pointer text-muted">
                {scene.fromSlide ? "Pokaż kod złożony ze slajdu" : "Pokaż kod zaproponowany przez AI"}
              </summary>
              <pre className="mt-2 max-h-56 overflow-auto whitespace-pre font-mono text-xs leading-5 text-muted">
                {scene.original.code}
              </pre>
              <button className="btn mt-2" onClick={props.onRevertToAi}>
                {scene.fromSlide ? "Wróć do wersji ze slajdu" : "Wróć do wersji AI"}
              </button>
            </details>
          )}

          {mode === "reject" && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                props.onReject(reason.trim());
                setMode("view");
                setReason("");
              }}
            >
              <input
                className="input"
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Dlaczego odrzucasz? (opcjonalnie, AI weźmie to pod uwagę)"
              />
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn-primary">
                  Odrzuć i poproś o inną
                </button>
                <button type="button" className="btn" onClick={() => setMode("view")}>
                  Anuluj
                </button>
              </div>
            </form>
          )}

          {mode === "view" && (
            <div className="decide">
              {kept ? (
                <>
                  <button className="btn btn-edit" onClick={() => setMode("edit")}>
                    ✎ Popraw kod
                  </button>
                  <button className="btn" onClick={props.onUndo}>
                    Cofnij decyzję
                  </button>
                </>
              ) : (
                <>
                  <button className="btn btn-accept" disabled={!spec} onClick={props.onAccept}>
                    {notes > 0 ? "✓ Akceptuj mimo uwag" : "✓ Akceptuj"}
                  </button>
                  <button className="btn btn-edit" onClick={() => setMode("edit")}>
                    ✎ Edytuj kod
                  </button>
                  <button className="btn btn-reject" onClick={() => setMode("reject")}>
                    ✗ Odrzuć
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
