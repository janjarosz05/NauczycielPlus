"use client";

import { useState, type Ref } from "react";
import { Move } from "@/components/bench/Move";
import { shortType } from "@/components/exam/TopicStep";
import { TruthBox } from "@/components/TruthBox";
import { countChecks } from "@/lib/animation/truth";
import { checkTask } from "@/lib/exams/guard";
import { groundTask, type MaterialIndex } from "@/lib/exams/material";
import type { Item } from "@/lib/exams/ops";
import { plPoints } from "@/lib/pl";
import type { TaskDraft } from "@/lib/types";
import { SourceLine } from "./SourceLine";
import { TaskForm } from "./TaskForm";
import { TaskView } from "./TaskView";

interface Props {
  item: Item;
  /** Otwarta jest jedna propozycja naraz. Pozostałe czekają jako wiersze. */
  open: boolean;
  progress: string;
  /** Zadanie przyszło na miejsce odrzuconego. */
  replacement?: boolean;
  headRef?: Ref<HTMLElement>;
  onOpen: () => void;
  onAccept: () => void;
  onSaveEdit: (draft: TaskDraft) => void;
  /** `another`: nauczyciel chce od razu inną propozycję na to miejsce. */
  onReject: (reason: string, another: boolean) => void;
  /** Tekst lekcji klasówki: aplikacja pokazuje, skąd jest zadanie, i sprawdza je na jego tle. */
  material?: MaterialIndex | null;
}

/** Propozycja AI, która czeka na decyzję nauczyciela. */
export function InboxCard({ item, open, progress, replacement, headRef, onOpen, onAccept, onSaveEdit, onReject, material }: Props) {
  const [editing, setEditing] = useState(false);
  const { draft } = item;

  if (!open) {
    return (
      <button type="button" className="row" data-testid="inbox-card" onClick={onOpen}>
        <span className="row-text">
          {replacement && <span className="font-bold text-ok">Za odrzucone: </span>}
          <strong className="font-bold">{shortType(draft.type)}.</strong> <span className="text-muted">{draft.content}</span>
        </span>
        <span className="flex-none text-sm text-muted">{plPoints(draft.points)} pkt</span>
      </button>
    );
  }

  const grounding = material ? groundTask(draft, material) : null;
  const checks = [...checkTask(draft), ...(grounding?.checks ?? [])];
  return (
    <Move
      testId="inbox-card"
      progress={progress}
      headRef={headRef}
      editing={editing}
      problems={countChecks(checks).problem > 0}
      another="inne"
      onAccept={onAccept}
      onEdit={() => setEditing(true)}
      onReject={(reason) => onReject(reason, true)}
      onRejectOnly={(reason) => onReject(reason, false)}
    >
      {editing ? (
        <TaskForm initial={draft} saveLabel="Zapisz moją wersję" onSave={onSaveEdit} onCancel={() => setEditing(false)} />
      ) : (
        <>
          <p className="text-sm text-muted">
            <span data-testid="proposal-badge">{draft.sample ? "Szablon z trybu próbnego" : "Propozycja AI"}</span>
            {replacement && " · za odrzucone"} · {shortType(draft.type)} ·{" "}
            {plPoints(draft.points)} pkt
          </p>
          <TaskView draft={draft} big />
          <SourceLine grounding={grounding} draft={draft} />
          <TruthBox checks={checks} />
          {draft.rationale && (
            <details>
              <summary className="cursor-pointer font-semibold text-muted">Dlaczego AI to proponuje?</summary>
              <p className="mt-1">{draft.rationale}</p>
            </details>
          )}
        </>
      )}
    </Move>
  );
}
