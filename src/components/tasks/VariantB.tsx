"use client";

import { useState } from "react";
import { useFormFocus } from "@/components/bench/useFormFocus";
import { TruthBox } from "@/components/TruthBox";
import { checkTask } from "@/lib/exams/guard";
import { isVariantStale, type Item } from "@/lib/exams/ops";
import type { TaskDraft, TaskVariant } from "@/lib/types";
import { TaskForm } from "./TaskForm";
import { TaskView } from "./TaskView";

export interface VariantActions {
  onReroll: () => void;
  onSaveEdit: (draft: TaskDraft) => void;
  onReset: () => void;
  onKeep: () => void;
}

const HOW: Record<TaskVariant["how"], { label: string; cls: string }> = {
  numbers: { label: "inne liczby, klucz policzony przez aplikację", cls: "text-ok" },
  options: { label: "inna kolejność odpowiedzi", cls: "text-ok" },
  same: { label: "to samo zadanie co w grupie A", cls: "text-warn" },
  own: { label: "Twoja wersja", cls: "text-ok" },
};

/** Wersja zadania dla grupy B: co zrobiła aplikacja, z możliwością innego losowania i własnej wersji. */
export function VariantB({ item, variant, actions }: { item: Item; variant: TaskVariant; actions: VariantActions }) {
  const [editing, setEditing] = useState(false);
  const { form, opener } = useFormFocus(editing);
  const checks = checkTask(variant.draft);
  const how = HOW[variant.how];
  return (
    <div ref={form} className="space-y-3 rounded-xl bg-background p-3" data-testid="variant-b">
      <p>
        <strong className="font-bold">Grupa B</strong> <span className={`font-semibold ${how.cls}`}>{how.label}</span>
      </p>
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
          <p className="text-sm text-muted">{variant.note}</p>
          {isVariantStale(item) && (
            <div className="space-y-2 text-warn" data-testid="variant-stale">
              <p className="font-semibold">Zadanie w grupie A zmieniło się, odkąd powstała Twoja wersja B. Sprawdź, czy nadal do siebie pasują.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn" onClick={actions.onKeep}>
                  Zostaw moją wersję B
                </button>
                <button type="button" className="btn" onClick={actions.onReset}>
                  Policz wersję B od nowa
                </button>
              </div>
            </div>
          )}
          {checks.some((c) => c.status === "problem") && <TruthBox checks={checks} />}
          <div className="flex flex-wrap gap-2">
            {(variant.how === "numbers" || variant.how === "options") && (
              <button type="button" className="btn" onClick={actions.onReroll}>
                {variant.how === "numbers" ? "Wylosuj inne liczby" : "Wylosuj inną kolejność"}
              </button>
            )}
            <button ref={opener} type="button" className="btn" onClick={() => setEditing(true)}>
              ✎ {variant.how === "same" ? "Wpisz własną wersję B" : "Popraw wersję B"}
            </button>
            {variant.how === "own" && (
              <button type="button" className="btn" onClick={actions.onReset}>
                Wróć do wersji aplikacji
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
