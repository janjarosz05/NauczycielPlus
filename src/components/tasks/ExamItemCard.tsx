"use client";

import { useState } from "react";
import { TruthBox } from "@/components/TruthBox";
import { checkTask } from "@/lib/exams/guard";
import { groundTask, type MaterialIndex } from "@/lib/exams/material";
import { isOwn, isVariantStale, type Item } from "@/lib/exams/ops";
import { plPoints } from "@/lib/pl";
import { TASK_TYPE_LABELS, type TaskDraft, type TaskVariant } from "@/lib/types";
import { SourceLine } from "./SourceLine";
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
  /** Działania na wersji dla grupy B. Brak pola: klasówka ma jedną grupę. */
  groupB?: VariantActions;
  /** Tekst lekcji klasówki: przy zadaniu widać, skąd jest. */
  material?: MaterialIndex | null;
}

interface VariantActions {
  onReroll: () => void;
  onSaveEdit: (draft: TaskDraft) => void;
  onReset: () => void;
  onKeep: () => void;
}

const HOW: Record<TaskVariant["how"], { label: string; cls: string }> = {
  numbers: { label: "inne liczby, klucz policzony przez logikę", cls: "text-ok" },
  options: { label: "inna kolejność odpowiedzi", cls: "text-ok" },
  same: { label: "to samo zadanie co w grupie A", cls: "text-amber-700" },
  own: { label: "Twoja wersja", cls: "text-ok" },
};

/** Wersja zadania dla grupy B: co zrobiła logika, z możliwością innego losowania i własnej wersji. */
function VariantB({ item, variant, actions }: { item: Item; variant: TaskVariant; actions: VariantActions }) {
  const [editing, setEditing] = useState(false);
  const checks = checkTask(variant.draft);
  const how = HOW[variant.how];
  return (
    <div className="space-y-2 rounded-md border border-border bg-background p-3 text-sm" data-testid="variant-b">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <strong className="text-sm">Grupa B</strong>
        <span className={how.cls}>{how.label}</span>
      </div>
      {editing ? (
        <TaskForm
          initial={variant.draft}
          lockPoints
          saveLabel="Zapisz wersję B"
          onSave={(d) => {
            actions.onSaveEdit(d);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          {variant.how !== "same" && <TaskView draft={variant.draft} />}
          <p className="text-muted">{variant.note}</p>
          {isVariantStale(item) && (
            <div className="space-y-2 rounded-md bg-card p-2 text-amber-700" data-testid="variant-stale">
              <p>Zadanie w grupie A zmieniło się, odkąd powstała Twoja wersja B. Sprawdź, czy nadal do siebie pasują.</p>
              <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={actions.onKeep}>
                  Zostaw moją wersję B
                </button>
                <button className="btn" onClick={actions.onReset}>
                  Policz wersję B od nowa
                </button>
              </div>
            </div>
          )}
          {checks.some((c) => c.status === "problem") && <TruthBox checks={checks} />}
          <div className="flex flex-wrap gap-2">
            {(variant.how === "numbers" || variant.how === "options") && (
              <button className="btn" onClick={actions.onReroll}>
                {variant.how === "numbers" ? "Wylosuj inne liczby" : "Wylosuj inną kolejność"}
              </button>
            )}
            <button className="btn" onClick={() => setEditing(true)}>
              ✎ {variant.how === "same" ? "Wpisz własną wersję B" : "Popraw wersję B"}
            </button>
            {variant.how === "own" && (
              <button className="btn" onClick={actions.onReset}>
                Wróć do wersji logiki
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Zadanie, które nauczyciel umieścił w klasówce. */
export function ExamItemCard({ item, no, isFirst, isLast, onMove, onSaveEdit, onTakeOut, onRevertToAi, groupB, material }: Props) {
  const [editing, setEditing] = useState(false);
  const own = isOwn(item);
  const { draft } = item;
  const grounding = material ? groundTask(draft, material) : null;
  const checks = [...checkTask(draft), ...(grounding?.checks ?? [])];
  const from = item.draft.sample || item.original?.sample ? "Z szablonu" : "Z AI";
  const origin = own ? "Twoje zadanie" : item.decision === "edited" ? `${from}, poprawione przez Ciebie` : `${from}, zaakceptowane`;

  return (
    <div className="kept space-y-2 rounded-lg border border-border bg-card p-4" data-testid="exam-item">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span>
          <strong className="text-sm">Zadanie {no}.</strong>{" "}
          <span className="text-muted">
            {TASK_TYPE_LABELS[draft.type]} · {plPoints(draft.points)} pkt
          </span>
        </span>
        <span className="badge-kept">{origin}</span>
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
          <SourceLine grounding={grounding} draft={draft} />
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

      {groupB && item.variantB && !editing && <VariantB item={item} variant={item.variantB} actions={groupB} />}
    </div>
  );
}
