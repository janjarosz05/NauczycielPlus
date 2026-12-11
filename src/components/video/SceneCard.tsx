"use client";

import { useMemo, useState } from "react";
import { parseScene } from "@/lib/animation/code";
import { describeScene, SCENE_KINDS } from "@/lib/animation/scene";
import { codeNumber } from "@/lib/animation/code";
import type { SceneDraft, SceneProposal, StoryboardItem } from "@/lib/types";
import { SceneCodeEditor } from "./SceneCodeEditor";
import { ScenePlayer } from "./ScenePlayer";

const BADGE = {
  pending: { label: "Czeka na Twoją decyzję", cls: "text-amber-600" },
  accepted: { label: "W filmiku (z AI, zaakceptowana)", cls: "text-accent" },
  edited: { label: "W filmiku (poprawiona przez Ciebie)", cls: "text-accent" },
  rejected: { label: "Odrzucona", cls: "text-muted" },
} as const;

interface Props {
  no: number;
  item: StoryboardItem;
  scene?: SceneProposal;
  rejectedCount: number;
  generating: boolean;
  onRequest: () => void;
  onAccept: () => void;
  onSaveEdit: (draft: SceneDraft) => void;
  onReject: (reason: string) => void;
  onUndo: () => void;
  onRevertToAi: () => void;
}

/** Jedna scena filmiku (dla jednego punktu scenariusza): podgląd, kod i decyzje nauczyciela. */
export function SceneCard(props: Props) {
  const { no, item, scene, rejectedCount, generating } = props;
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
      {scene && !generating && <span className={BADGE[scene.decision].cls}>{BADGE[scene.decision].label}</span>}
    </div>
  );

  if (generating) {
    return (
      <div className="space-y-2 rounded-lg border border-border bg-card p-4" data-testid="scene-card">
        {header}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex aspect-video w-full items-center justify-center rounded-md border border-dashed border-border text-sm text-muted">
            AI pisze kod sceny…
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
        <button className="btn" onClick={props.onRequest}>
          Poproś AI o propozycję sceny
        </button>
      </div>
    );
  }

  const kept = scene.decision === "accepted" || scene.decision === "edited";
  const spec = parsed.ok ? parsed.scene : null;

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
    <div className="space-y-3 rounded-lg border border-border bg-card p-4" data-testid="scene-card">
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
          {spec && (
            <p className="text-muted">
              Czas: {codeNumber(spec.duration)} s{spec.kind !== item.kind && ` · rodzaj w kodzie: ${SCENE_KINDS[spec.kind].label.toLowerCase()}`}
            </p>
          )}
          {spec && spec.kind !== item.kind && (
            <p className="rounded-md bg-background p-2 text-amber-700">
              W scenariuszu ta scena to „{SCENE_KINDS[item.kind].label}”. Jeśli chcesz taki rodzaj, odrzuć tę propozycję,
              a AI napisze nową.
            </p>
          )}
          <details open={!kept} className="rounded-md bg-background p-2">
            <summary className="cursor-pointer text-muted">Kod sceny</summary>
            <pre className="mt-2 max-h-56 overflow-auto whitespace-pre font-mono text-xs leading-5" data-testid="scene-code">
              {scene.draft.code}
            </pre>
          </details>
          {!kept && scene.draft.rationale && (
            <details className="text-muted">
              <summary className="cursor-pointer">Dlaczego AI to proponuje?</summary>
              <p className="mt-1">{scene.draft.rationale}</p>
            </details>
          )}
          {scene.decision === "edited" && (
            <details className="rounded-md bg-background p-2">
              <summary className="cursor-pointer text-muted">Pokaż kod zaproponowany przez AI</summary>
              <pre className="mt-2 max-h-56 overflow-auto whitespace-pre font-mono text-xs leading-5 text-muted">
                {scene.original.code}
              </pre>
              <button className="btn mt-2" onClick={props.onRevertToAi}>
                Wróć do wersji AI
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
            <div className="flex flex-wrap gap-2">
              {kept ? (
                <>
                  <button className="btn" onClick={() => setMode("edit")}>
                    ✎ Popraw kod
                  </button>
                  <button className="btn" onClick={props.onUndo}>
                    Cofnij decyzję
                  </button>
                </>
              ) : (
                <>
                  <button className="btn" disabled={!spec} onClick={props.onAccept}>
                    ✓ Akceptuj
                  </button>
                  <button className="btn" onClick={() => setMode("edit")}>
                    ✎ Edytuj kod
                  </button>
                  <button className="btn" onClick={() => setMode("reject")}>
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
