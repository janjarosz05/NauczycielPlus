"use client";

import { useState } from "react";
import { TruthBox } from "@/components/TruthBox";
import { countChecks } from "@/lib/animation/truth";
import { checkTask } from "@/lib/exams/guard";
import { groundTask, type MaterialIndex } from "@/lib/exams/material";
import type { Item } from "@/lib/exams/ops";
import { plPoints } from "@/lib/pl";
import { TASK_TYPE_LABELS, type TaskDraft } from "@/lib/types";
import { SourceLine } from "./SourceLine";
import { TaskForm } from "./TaskForm";
import { TaskView } from "./TaskView";

interface Props {
  item: Item;
  onAccept: () => void;
  onSaveEdit: (draft: TaskDraft) => void;
  /** `another`: nauczyciel chce od razu inną propozycję na to miejsce. */
  onReject: (reason: string, another: boolean) => void;
  /** Tekst lekcji klasówki: logika pokazuje, skąd jest zadanie, i sprawdza je na jego tle. */
  material?: MaterialIndex | null;
}

/** Propozycja AI, która czeka na decyzję nauczyciela. */
export function InboxCard({ item, onAccept, onSaveEdit, onReject, material }: Props) {
  const [mode, setMode] = useState<"view" | "edit" | "reject">("view");
  const [reason, setReason] = useState("");
  const { draft } = item;
  const grounding = material ? groundTask(draft, material) : null;
  const checks = [...checkTask(draft), ...(grounding?.checks ?? [])];
  const problems = countChecks(checks).problem;

  return (
    <div className="proposal space-y-3 rounded-lg border border-border bg-card p-4" data-testid="inbox-card">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex flex-wrap items-center gap-2 text-muted">
          <span className="badge-ai" data-testid="proposal-badge">
            {draft.sample ? "Szablon z trybu próbnego" : "Propozycja AI"}
          </span>
          {TASK_TYPE_LABELS[draft.type]} · {plPoints(draft.points)} pkt
        </span>
        <span className="badge-wait">Czeka na Twoją decyzję</span>
      </div>

      {mode === "edit" ? (
        <TaskForm
          initial={draft}
          saveLabel="Zapisz moją wersję"
          onSave={(d) => {
            onSaveEdit(d);
            setMode("view");
          }}
          onCancel={() => setMode("view")}
        />
      ) : (
        <>
          <TaskView draft={draft} />
          <SourceLine grounding={grounding} draft={draft} />
          <TruthBox checks={checks} />
          {draft.rationale && (
            <details className="text-sm text-muted">
              <summary className="cursor-pointer">Dlaczego AI to proponuje?</summary>
              <p className="mt-1">{draft.rationale}</p>
            </details>
          )}
        </>
      )}

      {mode === "reject" && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            onReject(reason.trim(), true);
          }}
        >
          <input
            className="input"
            aria-label="Powód odrzucenia"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Dlaczego odrzucasz? (opcjonalnie, AI weźmie to pod uwagę)"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary">
              Odrzuć i poproś o inne
            </button>
            <button type="button" className="btn" onClick={() => onReject(reason.trim(), false)}>
              Tylko odrzuć
            </button>
            <button type="button" className="btn" onClick={() => setMode("view")}>
              Anuluj
            </button>
          </div>
        </form>
      )}

      {mode === "view" && (
        <div className="decide">
          <button className="btn btn-accept" onClick={onAccept}>
            {problems > 0 ? "✓ Akceptuj mimo uwag" : "✓ Akceptuj"}
          </button>
          <button className="btn btn-edit" onClick={() => setMode("edit")}>
            ✎ Edytuj
          </button>
          <button className="btn btn-reject" onClick={() => setMode("reject")}>
            ✗ Odrzuć
          </button>
        </div>
      )}
    </div>
  );
}
