"use client";

import { useEffect, useId } from "react";
import { focusMovePair } from "@/components/bench/focus";
import { useFormFocus } from "@/components/bench/useFormFocus";
import { useKeepFocus } from "@/components/bench/useKeepFocus";
import { shortType } from "@/components/exam/TopicStep";
import { TruthBox } from "@/components/TruthBox";
import { checkTask } from "@/lib/exams/guard";
import { groundTask, type MaterialIndex } from "@/lib/exams/material";
import { isOwn, isVariantStale, type Item } from "@/lib/exams/ops";
import { plPoints } from "@/lib/pl";
import type { TaskDraft } from "@/lib/types";
import { SourceLine } from "./SourceLine";
import { TaskForm } from "./TaskForm";
import { TaskView } from "./TaskView";
import { VariantB, type VariantActions } from "./VariantB";

interface Props {
  item: Item;
  no: number;
  isFirst: boolean;
  isLast: boolean;
  /** Rozwinięte jest jedno zadanie naraz, to samo, które jest zaznaczone na kartce. */
  open: boolean;
  editing: boolean;
  onToggle: () => void;
  onEditing: (on: boolean) => void;
  onMove: (direction: -1 | 1) => void;
  onSaveEdit: (draft: TaskDraft) => void;
  onTakeOut: () => void;
  onRevertToAi: () => void;
  /** Działania na wersji dla grupy B. Brak pola: klasówka ma jedną grupę. */
  groupB?: VariantActions;
  /** Tekst lekcji klasówki: przy zadaniu widać, skąd jest. */
  material?: MaterialIndex | null;
}

function originOf(item: Item): string {
  if (isOwn(item)) return "Twoje zadanie";
  const from = item.draft.sample || item.original?.sample ? "Z szablonu" : "Z AI";
  return item.decision === "edited" ? `${from}, poprawione przez Ciebie` : `${from}, zaakceptowane`;
}

/** Zadanie, które leży na kartce: jeden wiersz, a po kliknięciu treść z kluczem i działania. */
export function ExamItemCard(props: Props) {
  const { item, no, isFirst, isLast, open, editing, onToggle, onEditing, onMove, onSaveEdit, onTakeOut, onRevertToAi, groupB, material } = props;
  const bodyId = useId();
  const { form, opener } = useFormFocus(open && editing);
  const { ref: box, onFocus } = useKeepFocus<HTMLLIElement>(".item-head");
  const own = isOwn(item);
  const { draft } = item;
  const grounding = material ? groundTask(draft, material) : null;
  const checks = [...checkTask(draft), ...(grounding?.checks ?? [])];
  const problem = checks.some((c) => c.status === "problem");
  const variant = groupB ? item.variantB : undefined;

  // Zadanie kliknięte na kartce może być w panelu poza widokiem.
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "nearest" });
  }, [box, open, editing]);

  const move = (dir: -1 | 1) => {
    onMove(dir);
    focusMovePair(() => box.current, dir);
  };

  return (
    <li ref={box} onFocus={onFocus} className="item" data-open={open || undefined} data-testid="exam-item">
      <button type="button" className="item-head" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
        <span className="item-no">{no}</span>
        <span className="row-text">{draft.content || "bez treści"}</span>
        {problem && (
          <span className="item-flag" data-tip="Kontrola aplikacji ma uwagę">
            !<span className="sr-only"> kontrola ma uwagę</span>
          </span>
        )}
        {variant && (variant.how === "same" || isVariantStale(item)) && (
          <span className="item-flag item-flag-soft" data-tip="Sprawdź wersję dla grupy B">
            B<span className="sr-only"> sprawdź wersję dla grupy B</span>
          </span>
        )}
        <span className="flex-none text-sm text-muted">{plPoints(draft.points)} pkt</span>
      </button>

      <div ref={form} id={bodyId} className="item-body" hidden={!open}>
        {editing ? (
          <TaskForm
            initial={draft}
            allowTypeChange={own}
            saveLabel="Zapisz"
            onSave={(d) => {
              onSaveEdit(d);
              onEditing(false);
            }}
            onCancel={() => onEditing(false)}
          />
        ) : (
          <>
            <p className="text-sm text-muted">
              {shortType(draft.type)} · {originOf(item)}
            </p>
            <TaskView draft={draft} />
            <SourceLine grounding={grounding} draft={draft} />
            {/* Na kartce kontrola odzywa się tylko wtedy, gdy coś się nie zgadza. */}
            {problem && <TruthBox checks={checks} />}
            <div className="flex flex-wrap gap-2">
              <button ref={opener} type="button" className="btn" onClick={() => onEditing(true)}>
                ✎ Popraw
              </button>
              <button
                type="button"
                className="btn btn-icon"
                data-move="-1"
                aria-label="Przesuń wyżej"
                data-tip="Przesuń wyżej"
                disabled={isFirst}
                onClick={() => move(-1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn btn-icon"
                data-move="1"
                aria-label="Przesuń niżej"
                data-tip="Przesuń niżej"
                disabled={isLast}
                onClick={() => move(1)}
              >
                ↓
              </button>
              <button type="button" className="btn" onClick={onTakeOut}>
                Zdejmij z kartki
              </button>
            </div>
            {!own && item.decision === "edited" && (
              <details>
                <summary className="cursor-pointer font-semibold text-muted">Pokaż wersję zaproponowaną przez AI</summary>
                <div className="mt-2 space-y-2">
                  <TaskView draft={item.original} muted />
                  <button type="button" className="btn" onClick={onRevertToAi}>
                    Wróć do wersji AI
                  </button>
                </div>
              </details>
            )}
            {variant && groupB && <VariantB item={item} variant={variant} actions={groupB} />}
          </>
        )}
      </div>
    </li>
  );
}
