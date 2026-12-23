"use client";

import { useState } from "react";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import { newId } from "@/lib/collection";
import * as ops from "@/lib/presentations/ops";
import type { OutlineItem, Presentation, TeacherProfile } from "@/lib/types";

export type Up = (fn: (p: Presentation) => Presentation) => void;

/** Prośby do AI o slajdy: które właśnie powstają i które się nie udały. */
export function useSlideRequests(profile: TeacherProfile, up: Up) {
  const [generating, setGenerating] = useState<string[]>([]);
  /** Błędy ostatniej próby dla punktu konspektu (itemId -> komunikat). */
  const [failed, setFailed] = useState<Record<string, string>>({});

  /** Prosi AI o propozycje slajdów dla wskazanych punktów konspektu (każdy osobno, równolegle). */
  async function request(items: OutlineItem[], base: Presentation) {
    const ids = items.map((o) => o.id);
    setGenerating((g) => [...g, ...ids]);
    setFailed((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !ids.includes(k))));
    await Promise.all(
      items.map(async (item) => {
        try {
          const draft = await getProvider().proposeSlide({
            topic: base.topic,
            item,
            outline: base.outline,
            index: base.outline.findIndex((o) => o.id === item.id),
            profile: profileForMaterial(profile, base),
            context: base.context,
            rejected: ops.rejectedSlides(base, item.id).map((s) => ({ draft: s.draft, reason: s.rejectionReason })),
          });
          up((x) => ops.addSlide(x, ops.newSlideProposal(newId(), item.id, draft)));
        } catch (err) {
          setFailed((f) => ({ ...f, [item.id]: aiErrorMessage(err) }));
        } finally {
          setGenerating((g) => g.filter((x) => x !== item.id));
        }
      }),
    );
  }

  return { generating, failed, request };
}
