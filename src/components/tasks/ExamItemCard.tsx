"use client";

import { useState } from "react";
import { TruthBox } from "@/components/TruthBox";
import { checkTask } from "@/lib/exams/guard";
import { isOwn, type Item } from "@/lib/exams/ops";
import { TASK_TYPE_LABELS, type TaskDraft } from "@/lib/types";
import { TaskForm } from "./TaskForm";
import { TaskView } from "./TaskView";

interface Props {
  item: Item;
  no: number;
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: -1 | 1) => void;
  onSaveEdit: (draft: TaskDraft) => void;
  onTakeOut: () => void;
  onRevertToAi: () => void;
}

/** Zadanie, które nauczyciel umieścił w klasówce. */
export function ExamItemCard({ item, no, isFirst, isLast, onMove, onSaveEdit, onTakeOut, onRevertToAi }: Props) {
  const [editing, setEditing] = useState(false);
  const own = isOwn(item);
  const { draft } = item;
  const checks = checkTask(draft);
  const origin = own ? "Twoje zadanie" : item.decision === "edited" ? "Z AI, poprawione przez Ciebie" : "Z AI, zaakceptowane";

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-4" data-testid="exam-item">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span>
          <strong className="text-sm">Zadanie {no}.</strong>{" "}
          <span className="text-muted">
            {TASK_TYPE_LABELS[draft.type]} · {draft.points} pkt
          </span>
        </span>
        <span className="text-accent">{origin}</span>
      </div>

      {editing ? (
        <TaskForm
          initial={draft}
          allowTypeChange={own}
          saveLabel="Zapisz"
          onSave={(d) => {
            onSaveEdit(d);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <TaskView draft={draft} />
          {/* W klasówce strażnik odzywa się tylko wtedy, gdy coś się nie zgadza. */}
          {checks.some((c) => c.status === "problem") && <TruthBox checks={checks} />}
        </>
      )}

      {!own && item.decision === "edited" && !editing && (
        <details className="rounded-md bg-background p-2 text-sm">
          <summary className="cursor-pointer text-muted">Pokaż wersję zaproponowaną przez AI</summary>
          <div className="mt-2 space-y-2">
            <TaskView draft={item.original} muted />
            <button className="btn" onClick={onRevertToAi}>
              Wróć do wersji AI
            </button>
          </div>
        </details>
      )}

      {!editing && (
        <div className="flex flex-wrap gap-2">
          <button className="btn" aria-label="Przesuń wyżej" disabled={isFirst} onClick={() => onMove(-1)}>
            ↑
          </button>
          <button className="btn" aria-label="Przesuń niżej" disabled={isLast} onClick={() => onMove(1)}>
            ↓
          </button>
          <button className="btn" onClick={() => setEditing(true)}>
            ✎ Popraw
          </button>
          <button className="btn" onClick={onTakeOut}>
            {own ? "Usuń" : "Wyjmij z klasówki"}
          </button>
        </div>
      )}
    </div>
  );
}
