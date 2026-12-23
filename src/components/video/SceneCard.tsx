"use client";

import { useMemo, type Ref } from "react";
import { AiError } from "@/components/AiError";
import { Move } from "@/components/bench/Move";
import { parseScene } from "@/lib/animation/code";
import { SCENE_KINDS } from "@/lib/animation/scene";
import * as ops from "@/lib/videos/ops";
import type { Video } from "@/lib/types";
import { SceneCodeEditor } from "./SceneCodeEditor";
import { inspect, SceneNotes } from "./SceneNotes";
import { useKeepFocus } from "@/components/bench/useKeepFocus";
import type { SceneDesk } from "./useSceneDesk";
import type { SceneRequests } from "./useSceneRequests";

/** Karta bieżącej sceny: czekanie na AI, propozycja do decyzji, przyjęta scena albo jej poprawianie. */
export function SceneCard({
  v,
  desk,
  requests,
  headRef,
}: {
  v: Video;
  desk: SceneDesk;
  requests: SceneRequests;
  /** Tu wraca fokus po decyzji. */
  headRef: Ref<HTMLElement>;
}) {
  const { item, index, scene, draft } = desk;
  const parsed = useMemo(() => (scene ? parseScene(scene.draft.code) : null), [scene]);
  // Po anulowaniu wraca na „Popraw”, a gdy go nie ma (czekanie na AI), na nagłówek karty.
  const keep = useKeepFocus<HTMLDivElement>(".btn-edit, [data-edit], [data-head], header");
  const no = `Scena ${index + 1} z ${v.storyboard.length}`;
  const name = (
    <h3 className="text-lg leading-snug">
      <span className="text-muted">{SCENE_KINDS[item.kind].label}:</span> {item.title || "bez tytułu"}
    </h3>
  );
  const request = () => requests.request([item], v);

  if (requests.generating.includes(item.id)) {
    return (
      <div {...keep} className="film-card" data-testid="scene-card">
        <p ref={headRef as Ref<HTMLParagraphElement>} data-head tabIndex={-1} className="font-bold">
          {no}
        </p>
        {name}
        <div className="empty space-y-3" data-testid="scene-waiting" role="status">
          <p>
            {requests.fixing.includes(item.id)
              ? "Automatyczna kontrola ma uwagi do pierwszej wersji. AI poprawia scenę…"
              : "AI pisze scenę…"}
          </p>
          <span className="skeleton-line w-4/5" />
          <span className="skeleton-line w-3/5" />
        </div>
      </div>
    );
  }

  if (!scene || !parsed) {
    const rejected = ops.rejectedScenes(v, item.id).length;
    const error = requests.failed[item.id];
    return (
      <div {...keep} className="film-card" data-testid="scene-card">
        <p ref={headRef as Ref<HTMLParagraphElement>} data-head tabIndex={-1} className="font-bold">
          {no}
        </p>
        {name}
        <p className="text-muted">
          Ta scena nie ma jeszcze propozycji{rejected > 0 ? ` (odrzucone propozycje: ${rejected})` : ""}.
        </p>
        {error ? (
          <AiError message={error} onRetry={request} />
        ) : (
          <button type="button" className="btn-primary" onClick={request}>
            Poproś AI o propozycję sceny
          </button>
        )}
      </div>
    );
  }

  const kept = ops.isKeptScene(scene);
  const stale = ops.isStale(scene, item);
  const { spec, notes } = inspect(scene, parsed);
  const details = (
    <SceneNotes
      item={item}
      scene={scene}
      parsed={parsed}
      stale={stale}
      onKeep={desk.keep}
      onRenew={() => desk.reject("Scenariusz tej sceny się zmienił.")}
      onRevert={desk.revert}
    />
  );
  const editor = draft && (
    <SceneCodeEditor
      draft={draft}
      saveLabel={kept ? "Zapisz" : "Zapisz moją wersję"}
      onChange={desk.change}
      onSave={desk.save}
      onCancel={desk.cancel}
    />
  );
  const badge =
    scene.decision === "edited"
      ? "W filmiku (poprawiona przez Ciebie)"
      : scene.fromSlide
        ? `W filmiku (ze slajdu ${scene.fromSlide})`
        : "W filmiku (z AI, zaakceptowana)";

  if (kept && !draft) {
    return (
      <div {...keep} className="film-card" data-testid="scene-card">
        <header ref={headRef} tabIndex={-1} className="flex flex-wrap items-center justify-between gap-2">
          <strong>{no}</strong>
          <span className="badge-kept">{badge}</span>
        </header>
        {name}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" data-edit onClick={desk.edit}>
            ✎ Popraw
          </button>
          <button type="button" className="btn" onClick={desk.undo}>
            Cofnij decyzję
          </button>
        </div>
        {details}
      </div>
    );
  }

  return (
    <div {...keep}>
      <Move
        key={scene.id}
        testId="scene-card"
        headRef={headRef}
        progress={no.toLowerCase()}
        editing={!!draft}
        problems={notes > 0}
        another="inną"
        cannotAccept={!spec}
        onAccept={desk.accept}
        onEdit={desk.edit}
        onReject={desk.reject}
      >
        {name}
        {editor ?? details}
        {!spec && !draft && (
          <p className="font-bold text-danger">
            Tej sceny nie da się zaakceptować, dopóki ma błąd. Popraw ją albo odrzuć.
          </p>
        )}
      </Move>
    </div>
  );
}
