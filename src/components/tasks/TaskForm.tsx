"use client";

import { useState } from "react";
import { NumberField } from "@/components/NumberField";
import { TruthBox } from "@/components/TruthBox";
import { checkTask } from "@/lib/exams/guard";
import { TASK_TYPE_LABELS, type TaskDraft, type TaskType } from "@/lib/types";

const ANSWER_HINT: Record<TaskType, string> = {
  zamkniete: "np. B",
  otwarte: "np. kryteria oceny: definicja (1 pkt), przykład (1 pkt)",
  "prawda-falsz": "P albo F",
  uzupelnianie: "słowa, które należy wpisać",
  obliczeniowe: "np. 24 cm²",
};

const withOptions = (d: TaskDraft): TaskDraft =>
  d.type === "zamkniete" ? { ...d, options: [0, 1, 2, 3].map((i) => d.options?.[i] ?? "") } : d;

interface Props {
  initial: TaskDraft;
  /** Typ można zmienić tylko we własnym zadaniu. */
  allowTypeChange?: boolean;
  /** Wersja dla grupy B: punkty zawsze idą za grupą A, więc pola punktów nie ma. */
  lockPoints?: boolean;
  saveLabel: string;
  onSave: (draft: TaskDraft) => void;
  onCancel: () => void;
}

/** Formularz zadania: do poprawiania propozycji AI i do pisania własnych zadań. */
export function TaskForm({ initial, allowTypeChange = false, lockPoints = false, saveLabel, onSave, onCancel }: Props) {
  const [d, setD] = useState<TaskDraft>(() => withOptions(initial));
  const set = (patch: Partial<TaskDraft>) => setD((cur) => withOptions({ ...cur, ...patch }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const options = d.type === "zamkniete" ? d.options?.map((o) => o.trim()) : undefined;
    onSave({ ...d, content: d.content.trim(), answer: d.answer.trim(), options });
  }

  return (
    <form className="space-y-2" onSubmit={submit}>
      {allowTypeChange && (
        <label className="block text-sm">
          Typ zadania
          <select className="input" value={d.type} onChange={(e) => set({ type: e.target.value as TaskType })}>
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
              <option key={t} value={t}>
                {TASK_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block text-sm">
        Treść zadania
        <textarea
          className="input min-h-20"
          required
          value={d.content}
          onChange={(e) => set({ content: e.target.value })}
        />
      </label>
      {d.type === "zamkniete" && (
        <fieldset className="space-y-1 text-sm">
          <legend>Odpowiedzi do wyboru (puste pola zostaną pominięte)</legend>
          {d.options?.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-4 text-muted">{"ABCD"[i]}.</span>
              <input
                className="input"
                aria-label={`Odpowiedź ${"ABCD"[i]}`}
                value={o}
                onChange={(e) => set({ options: d.options!.map((x, j) => (j === i ? e.target.value : x)) })}
              />
            </div>
          ))}
        </fieldset>
      )}
      <div className="flex flex-wrap gap-3">
        <label className="block min-w-48 flex-1 text-sm">
          Odpowiedź / klucz
          <input
            className="input"
            value={d.answer}
            placeholder={ANSWER_HINT[d.type]}
            onChange={(e) => set({ answer: e.target.value })}
          />
        </label>
        {lockPoints ? (
          <p className="self-end pb-2 text-sm text-muted">Punkty: {String(d.points).replace(".", ",")} (jak w grupie A)</p>
        ) : (
          <label className="block text-sm">
            Punkty
            <NumberField
              min={0}
              integer={false}
              className="input max-w-24"
              value={d.points}
              onChange={(n) => set({ points: n ?? 0 })}
            />
          </label>
        )}
      </div>
      <TruthBox checks={checkTask(d)} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary">
          {saveLabel}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Anuluj
        </button>
      </div>
    </form>
  );
}
