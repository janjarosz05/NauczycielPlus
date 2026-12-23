"use client";

import { useState } from "react";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import { newId } from "@/lib/collection";
import { titleFromTopic } from "@/lib/title";
import type { TeacherProfile, Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import type { Up } from "./useSceneRequests";

/** Prośba do AI o scenariusz. Żyje poza panelem, więc zmiana kroku nie gubi stanu „AI pisze”. */
export function useStoryboardRequest(v: Video, up: Up, profile: TeacherProfile) {
  const [count, setCount] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Ile razy AI ułożyło tu scenariusz: telefon po każdym pokazuje kartkę. */
  const [made, setMade] = useState(0);

  async function propose() {
    setError("");
    setBusy(true);
    try {
      const drafts = await getProvider().proposeStoryboard({
        topic: v.topic,
        count,
        profile: profileForMaterial(profile, v),
        context: v.context,
      });
      up((x) => ({ ...ops.setStoryboardFromAi(x, drafts, drafts.map(() => newId())), title: titleFromTopic(x.title, v.topic) }));
      setMade((n) => n + 1);
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return { count, setCount, busy, error, made, propose };
}

export type StoryboardRequest = ReturnType<typeof useStoryboardRequest>;
