"use client";

import { useState } from "react";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import { newId } from "@/lib/collection";
import * as ops from "@/lib/presentations/ops";
import { titleFromTopic } from "@/lib/title";
import type { Presentation, TeacherProfile } from "@/lib/types";
import type { Up } from "./useSlideRequests";

/** Prośba do AI o konspekt. Stan jest wspólny dla panelu (przycisk) i kartki (miejsce na punkty). */
export function useOutlineRequest(p: Presentation, profile: TeacherProfile, up: Up) {
  const [count, setCount] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Ile konspektów AI już tu ułożyło: po tym telefon wie, że czas pokazać kartkę. */
  const [made, setMade] = useState(0);

  async function propose() {
    if (!p.topic.trim()) return;
    setError("");
    setBusy(true);
    // „Od nowa” przy zatwierdzonym konspekcie cofa zatwierdzenie dopiero razem z nową wersją: błąd AI niczego nie rusza.
    const replacing = p.stage === "slides";
    try {
      const drafts = await getProvider().proposeOutline({
        topic: p.topic,
        count,
        profile: profileForMaterial(profile, p),
        context: p.context,
      });
      up((x) => ({
        ...ops.setOutlineFromAi(replacing ? ops.reopenOutline(x) : x, drafts, drafts.map(() => newId())),
        title: titleFromTopic(x.title, p.topic),
      }));
      setMade((n) => n + 1);
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return { count, setCount, busy, error, made, propose };
}
