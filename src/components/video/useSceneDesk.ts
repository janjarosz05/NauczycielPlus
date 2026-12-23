"use client";

import { useEffect, useState, type RefObject } from "react";
import { parseScene } from "@/lib/animation/code";
import type { SceneSpec } from "@/lib/animation/scene";
import type { Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import type { SceneRequests, Up } from "./useSceneRequests";

export interface Draft {
  code: string;
  /** Ostatnia poprawna wersja: to ona gra w podglądzie, gdy w kodzie jest błąd. */
  good: SceneSpec | null;
}

const good = (code: string) => {
  const r = parseScene(code);
  return r.ok ? r.scene : null;
};

/**
 * Stół ze scenami: która scena leży przed nauczycielem, co w niej właśnie poprawia i co dzieje się po decyzji.
 * Niezapisane poprawki są przy scenie, więc przejście do innej sceny ich nie gubi.
 */
export function useSceneDesk(
  v: Video,
  up: Up,
  requests: SceneRequests,
  head: RefObject<HTMLElement | null>,
  top: RefObject<HTMLDivElement | null>,
) {
  const [selected, setSelected] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [decided, setDecided] = useState(0);

  // Bez wyboru leży pierwsza scena bez decyzji „tak”. Ten wybór nie skacze, gdy sceny przychodzą od AI po kolei.
  const item =
    v.storyboard.find((o) => o.id === selected) ??
    v.storyboard.find((o) => {
      const s = ops.currentScene(v, o.id);
      return !s || !ops.isKeptScene(s);
    }) ??
    v.storyboard[0];
  const index = item ? v.storyboard.indexOf(item) : -1;
  const scene = item && ops.currentScene(v, item.id);
  const draft = scene ? drafts[scene.id] : undefined;

  // Po decyzji fokus idzie na żółty pasek następnej sceny, a panel wraca na górę (na telefonie: do podglądu).
  useEffect(() => {
    if (!decided) return;
    head.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "start" });
  }, [decided, head, top]);

  function select(id: string) {
    setSelected(id);
  }

  function step(by: -1 | 1) {
    const next = v.storyboard[index + by];
    if (next) setSelected(next.id);
  }

  /** Zapisuje decyzję i przechodzi do następnej sceny, która czeka. Gdy żadna nie czeka, zostaje na tej. */
  function decide(change: (x: Video) => Video) {
    const next = change(v);
    up(change);
    const order = [...next.storyboard.slice(index + 1), ...next.storyboard.slice(0, index)];
    const waiting = order.find((o) => ops.currentScene(next, o.id)?.decision === "pending");
    setSelected(waiting?.id ?? item.id);
    setDecided((n) => n + 1);
    return next;
  }

  const closeDraft = (id: string) => setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== id)));

  return {
    item,
    index,
    scene,
    draft,
    select,
    step,
    accept: () => scene && decide((x) => ops.acceptScene(x, scene.id)),
    reject(reason: string) {
      if (!scene) return;
      closeDraft(scene.id);
      const next = decide((x) => ops.rejectScene(x, scene.id, reason));
      requests.request([item], next);
    },
    undo() {
      if (!scene) return;
      setSelected(item.id);
      up((x) => ops.undoSceneDecision(x, scene.id));
    },
    revert() {
      if (!scene) return;
      setSelected(item.id);
      up((x) => ops.revertSceneToAi(x, scene.id));
    },
    keep: () => scene && up((x) => ops.keepSceneForItem(x, scene.id)),
    edit() {
      if (!scene) return;
      setSelected(item.id);
      setDrafts((d) => ({ ...d, [scene.id]: { code: scene.draft.code, good: good(scene.draft.code) } }));
    },
    change(code: string) {
      if (scene) setDrafts((d) => ({ ...d, [scene.id]: { code, good: good(code) ?? d[scene.id]?.good ?? null } }));
    },
    cancel: () => scene && closeDraft(scene.id),
    save() {
      if (!scene || !draft) return;
      closeDraft(scene.id);
      decide((x) => ops.saveSceneEdit(x, scene.id, { ...scene.draft, code: draft.code.trim() }));
    },
  };
}

export type SceneDesk = ReturnType<typeof useSceneDesk>;
