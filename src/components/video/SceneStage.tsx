"use client";

import { useMemo } from "react";
import { Strip, type StripItem } from "@/components/bench/Strip";
import { parseScene } from "@/lib/animation/code";
import { describeScene } from "@/lib/animation/scene";
import type { Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import { ScenePlayer } from "./ScenePlayer";
import { SceneThumb } from "./SceneThumb";
import type { SceneDesk } from "./useSceneDesk";
import type { SceneRequests } from "./useSceneRequests";

/** Bieżąca scena w dużym odtwarzaczu (przy poprawianiu: wersja z edytora) albo to, czego jeszcze brakuje. */
export function CurrentScene({ desk, requests }: { desk: SceneDesk; requests: SceneRequests }) {
  const { item, scene, draft } = desk;
  const parsed = useMemo(() => (scene ? parseScene(scene.draft.code) : null), [scene]);
  const busy = requests.generating.includes(item.id);
  const spec = draft ? draft.good : parsed?.ok ? parsed.scene : null;

  if (!busy && scene && spec) {
    return (
      <div data-testid="scene-player" data-player>
        <ScenePlayer key={scene.id} scenes={[spec]} label={describeScene(spec)} />
      </div>
    );
  }
  return (
    <div className="empty film-blank">
      {busy
        ? requests.fixing.includes(item.id)
          ? "AI poprawia tę scenę…"
          : "AI przygotowuje tę scenę…"
        : scene
          ? "W tekście sceny są błędy. Popraw je, a scena się pokaże."
          : "Ta scena jest jeszcze pusta."}
    </div>
  );
}

/** Taśma wszystkich scen. Stan sceny widać po znaku, nie tylko po kolorze. */
export function SceneStrip({
  v,
  desk,
  requests,
  onPick,
}: {
  v: Video;
  desk: SceneDesk;
  requests: SceneRequests;
  onPick: (id: string) => void;
}) {
  const items: StripItem[] = v.storyboard.map((o, i) => {
    const scene = ops.currentScene(v, o.id);
    const parsed = scene && parseScene(scene.draft.code);
    const busy = requests.generating.includes(o.id);
    return {
      id: o.id,
      no: i + 1,
      title: o.title || "bez tytułu",
      state: busy ? "busy" : !scene ? "empty" : ops.isKeptScene(scene) ? "kept" : "waiting",
      thumb: !busy && parsed?.ok ? <SceneThumb scene={parsed.scene} /> : <span className="film-thumb">{busy ? "…" : scene ? "!" : ""}</span>,
    };
  });
  return <Strip label="Sceny" one="Scena" feminine items={items} current={desk.item.id} onSelect={onPick} />;
}
