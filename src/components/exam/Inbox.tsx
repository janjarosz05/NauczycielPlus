"use client";

import { useState } from "react";
import { AiError } from "@/components/AiError";
import { InboxCard } from "@/components/tasks/InboxCard";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import type { MaterialIndex } from "@/lib/exams/material";
import * as ops from "@/lib/exams/ops";
import { newId } from "@/lib/exams/store";
import { plural } from "@/lib/pl";
import type { Exam, TeacherProfile } from "@/lib/types";
import type { Up } from "./useGenerator";

/** Miejsce na propozycje, zanim przyjdą: widać, że AI pracuje i od ilu sekund. */
export function Waiting({ count, seconds }: { count: number; seconds: number }) {
  return (
    <div className="space-y-3 rounded-lg border border-dashed border-line-strong bg-card p-4" data-testid="ai-waiting">
      <p role="status" className="text-sm font-medium">
        AI układa {count} {plural(count, "propozycję", "propozycje", "propozycji")}…{" "}
        <span className="font-normal text-muted tabular-nums">{seconds} s</span>
      </p>
      {Array.from({ length: Math.min(count, 3) }, (_, i) => (
        <div key={i} className="space-y-2 rounded-md border border-border p-3" aria-hidden>
          <span className="skeleton-line w-1/3" />
          <span className="skeleton-line w-11/12" />
          <span className="skeleton-line w-3/4" />
        </div>
      ))}
    </div>
  );
}

/** Skrzynka propozycji: decyzja o każdej i zamienniki za odrzucone. */
export function Inbox({
  exam,
  profile,
  up,
  pending,
  material,
}: {
  exam: Exam;
  profile: TeacherProfile;
  up: Up;
  pending: ops.Item[];
  material: MaterialIndex | null;
}) {
  const [replacing, setReplacing] = useState(0);
  /** Zamienniki, których AI nie dostarczyło: odrzucone zadanie, powód i komunikat. */
  const [failed, setFailed] = useState<{ item: ops.Item; reason: string; message: string }[]>([]);

  function reject(item: ops.Item, reason: string, another: boolean) {
    up((e) => ops.reject(e, item.id, reason));
    if (another) void requestReplacement(item, reason);
  }

  async function requestReplacement(item: ops.Item, reason: string) {
    setFailed((f) => f.filter((x) => x.item.id !== item.id));
    setReplacing((n) => n + 1);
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
      if (replacement) up((e) => ops.insertAfter(e, item.id, [ops.newProposal(newId(), replacement)]));
    } catch (err) {
      setFailed((f) => [...f, { item, reason, message: aiErrorMessage(err) }]);
    } finally {
      setReplacing((n) => n - 1);
    }
  }

  // Zamiennik ma sens tylko dla zadania, które nadal jest odrzucone (nauczyciel mógł cofnąć decyzję).
  const stillRejected = failed.filter((f) => exam.items.find((x) => x.id === f.item.id)?.decision === "rejected");

  return (
    <div className="space-y-3">
      {pending.length > 0 && (
        <p className="text-sm font-medium" data-testid="inbox-summary">
          Czeka na Twoją decyzję: {pending.length}
        </p>
      )}
      {pending.map((p) => (
        <InboxCard
          key={p.id}
          item={p}
          onAccept={() => up((e) => ops.accept(e, p.id))}
          onSaveEdit={(d) => up((e) => ops.saveEdit(e, p.id, d))}
          onReject={(reason, another) => reject(p, reason, another)}
          material={material}
        />
      ))}
      {replacing > 0 && <p className="text-sm text-muted">AI przygotowuje zamiennik…</p>}
      {stillRejected.map((f) => (
        <AiError
          key={f.item.id}
          message={`Zamiennik odrzuconego zadania nie powstał. ${f.message}`}
          onRetry={() => requestReplacement(f.item, f.reason)}
        />
      ))}
    </div>
  );
}
