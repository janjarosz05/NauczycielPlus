"use client";

import { useState } from "react";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import * as ops from "@/lib/exams/ops";
import { newId } from "@/lib/exams/store";
import type { Exam, TeacherProfile } from "@/lib/types";
import type { Up } from "./useGenerator";

/** Zamienniki za odrzucone zadania: AI dostaje powód i to, co już było, a nowa propozycja wchodzi na to samo miejsce. */
export function useReplacements(exam: Exam, profile: TeacherProfile, up: Up) {
  /** Odrzucone zadania, na których miejsce AI właśnie układa inne. */
  const [waiting, setWaiting] = useState<string[]>([]);
  /** Zadania, które przyszły na miejsce odrzuconych. */
  const [arrived, setArrived] = useState<string[]>([]);
  /** Zamienniki, których AI nie dostarczyło: odrzucone zadanie, powód i komunikat. */
  const [failed, setFailed] = useState<{ item: ops.Item; reason: string; message: string }[]>([]);

  async function request(item: ops.Item, reason: string) {
    setFailed((f) => f.filter((x) => x.item.id !== item.id));
    setWaiting((w) => [...w, item.id]);
    const others = { ...exam, items: exam.items.filter((p) => p.id !== item.id) };
    const memory = ops.aiMemory(others);
    try {
      const [replacement] = await getProvider().proposeTasks({
        topic: exam.topic,
        count: 1,
        types: [item.draft.type],
        profile: profileForMaterial(profile, exam),
        existing: memory.existing,
        rejected: [...memory.rejected, { draft: item.draft, reason: reason || undefined }],
        ...(exam.material?.trim() ? { material: exam.material.trim() } : {}),
      });
      if (replacement) {
        const id = newId();
        up((e) => ops.insertAfter(e, item.id, [ops.newProposal(id, replacement)]));
        setArrived((a) => [...a, id]);
      }
    } catch (err) {
      setFailed((f) => [...f, { item, reason, message: aiErrorMessage(err) }]);
    } finally {
      setWaiting((w) => w.filter((id) => id !== item.id));
    }
  }

  // Zamiennik ma sens tylko dla zadania, które nadal jest odrzucone (nauczyciel mógł cofnąć decyzję).
  const stillRejected = failed.filter((f) => exam.items.find((x) => x.id === f.item.id)?.decision === "rejected");
  return { waiting, arrived, failed: stillRejected, request };
}
