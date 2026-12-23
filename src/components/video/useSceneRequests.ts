"use client";

import { useRef, useState } from "react";
import { getProvider } from "@/lib/ai";
import { proposeCheckedScene } from "@/lib/ai/checked";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import { newId } from "@/lib/collection";
import type { StoryboardItem, TeacherProfile, Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";

export type Up = (fn: (v: Video) => Video) => void;

/** Prośby do AI o sceny: które trwają, które AI poprawia i które się nie udały. */
export function useSceneRequests(up: Up, profile: TeacherProfile) {
  const [generating, setGenerating] = useState<string[]>([]);
  /** Punkty scenariusza, których pierwszą wersję automatyczna kontrola odesłała AI do poprawki. */
  const [fixing, setFixing] = useState<string[]>([]);
  /** Błędy ostatniej próby dla punktu scenariusza (itemId -> komunikat). */
  const [failed, setFailed] = useState<Record<string, string>>({});
  /** Po powrocie do scenariusza i ponownym zatwierdzeniu nie pytamy drugi raz o sceny, które AI jeszcze pisze. */
  const inFlight = useRef(new Set<string>());

  /**
   * Prosi AI o kod scen dla wskazanych punktów scenariusza (każda scena osobno, równolegle).
   * Każdą wersję sprawdza automatyczna kontrola. Przy uwagach AI poprawia raz, a raport z tego
   * zostaje przy propozycji (lib/ai/checked.ts). Decyzję i tak podejmuje nauczyciel.
   */
  async function request(wanted: StoryboardItem[], base: Video) {
    const items = wanted.filter((o) => !inFlight.current.has(o.id));
    const ids = items.map((o) => o.id);
    ids.forEach((id) => inFlight.current.add(id));
    setGenerating((g) => [...g, ...ids]);
    setFailed((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !ids.includes(k))));
    await Promise.all(
      items.map(async (item) => {
        try {
          const { draft, report } = await proposeCheckedScene(
            getProvider(),
            {
              topic: base.topic,
              item,
              storyboard: base.storyboard,
              index: base.storyboard.findIndex((o) => o.id === item.id),
              profile: profileForMaterial(profile, base),
              context: base.context,
              rejected: ops.rejectedScenes(base, item.id).map((s) => ({ draft: s.draft, reason: s.rejectionReason })),
            },
            { onFixing: () => setFixing((f) => [...f, item.id]) },
          );
          up((x) => ops.addScene(x, ops.newSceneProposal(newId(), item.id, draft, item, report)));
        } catch (err) {
          setFailed((f) => ({ ...f, [item.id]: aiErrorMessage(err) }));
        } finally {
          inFlight.current.delete(item.id);
          setGenerating((g) => g.filter((x) => x !== item.id));
          setFixing((f) => f.filter((x) => x !== item.id));
        }
      }),
    );
  }

  return { generating, fixing, failed, request };
}

export type SceneRequests = ReturnType<typeof useSceneRequests>;
