"use client";

import { useId, useState } from "react";
import { NumberField } from "@/components/NumberField";
import { TruthBox } from "@/components/TruthBox";
import { afterAnswerLetter, answerIndex, filledOptions, LETTERS, tidyTask } from "@/lib/exams/draft";
import { checkTask } from "@/lib/exams/guard";
import { plPoints } from "@/lib/pl";
import { TASK_TYPE_LABELS, type TaskDraft, type TaskType } from "@/lib/types";

const ANSWER_HINT: Record<Exclude<TaskType, "zamkniete" | "prawda-falsz">, string> = {
  otwarte: "np. kryteria oceny: definicja (1 pkt), przykład (1 pkt)",
  uzupelnianie: "słowa, które należy wpisać",
  obliczeniowe: "np. 24 cm²",
};

/** Zadanie zamknięte ma w formularzu co najmniej cztery pola, a gdy AI dało więcej odpowiedzi, tyle ile trzeba. */
const withFields = (d: TaskDraft, options = d.options ?? []): TaskDraft =>
  d.type === "zamkniete" ? { ...d, options: Array.from({ length: Math.max(4, options.length) }, (_, i) => options[i] ?? "") } : d;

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
  const [d, setD] = useState<TaskDraft>(() => withFields(initial, filledOptions(initial)));
  const set = (patch: Partial<TaskDraft>) => setD((cur) => withFields({ ...cur, ...patch }));
  // Kontrola patrzy na zadanie tak, jak zostanie zapisane, a nie na puste pola w formularzu.
  const ready = tidyTask(d);
  const checks = d.type === "zamkniete" && filledOptions(ready).length < 2 ? [] : checkTask(ready);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(ready);
      }}
    >
      {allowTypeChange && (
        <label className="block text-sm">
          Typ zadania
          <select
            className="input"
            value={d.type}
            // Klucz jednego typu nic nie znaczy w innym („B” w zadaniu otwartym), więc zaczyna się od nowa.
            onChange={(e) => set({ type: e.target.value as TaskType, answer: "" })}
          >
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
        <textarea className="input min-h-20" required value={d.content} onChange={(e) => set({ content: e.target.value })} />
      </label>
      {d.type === "zamkniete" && <Options d={d} ready={ready} set={set} />}
      {d.type === "prawda-falsz" && <TrueFalse answer={d.answer} onChange={(answer) => set({ answer })} />}
      <div className="flex flex-wrap gap-3">
        {d.type !== "zamkniete" && d.type !== "prawda-falsz" && (
          <label className="block min-w-48 flex-1 text-sm">
            Odpowiedź / klucz
            <textarea
              className="input field-sizing-content min-h-10"
              rows={1}
              value={d.answer}
              placeholder={ANSWER_HINT[d.type]}
              onChange={(e) => set({ answer: e.target.value })}
            />
          </label>
        )}
        {lockPoints ? (
          <p className="self-end pb-2 text-sm text-muted">Punkty: {plPoints(d.points)} (jak w grupie A)</p>
        ) : (
          <label className="block text-sm">
            Punkty
            <NumberField min={0} integer={false} className="input max-w-24" value={d.points} onChange={(n) => set({ points: n ?? 0 })} />
          </label>
        )}
      </div>
      <TruthBox checks={checks} />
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

/** Odpowiedzi A, B, C, D: poprawną zaznacza się przy niej, więc litery w kluczu nie trzeba wpisywać. */
function Options({ d, ready, set }: { d: TaskDraft; ready: TaskDraft; set: (patch: Partial<TaskDraft>) => void }) {
  const name = useId();
  const options = d.options ?? [];
  const marked = answerIndex(d.answer);
  const printed = answerIndex(ready.answer);
  const note = afterAnswerLetter(d.answer);
  return (
    <fieldset className="space-y-1.5 text-sm">
      <legend className="mb-1">Odpowiedzi do wyboru. Zaznacz poprawną, puste pola zostaną pominięte.</legend>
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <label className="flex min-h-8 cursor-pointer items-center gap-1.5">
            <input
              type="radio"
              className="h-4 w-4 accent-[var(--ok)]"
              name={name}
              aria-label={`Poprawna: ${LETTERS[i]}`}
              checked={marked === i}
              onChange={() => set({ answer: LETTERS[i] })}
            />
            <span className={`w-4 ${marked === i ? "font-semibold text-ok" : "text-muted"}`}>{LETTERS[i]}.</span>
          </label>
          <input
            className="input"
            aria-label={`Odpowiedź ${LETTERS[i]}`}
            value={o}
            onChange={(e) => set({ options: options.map((x, j) => (j === i ? e.target.value : x)) })}
          />
        </div>
      ))}
      {marked !== null && printed !== null && marked !== printed && (
        <p className="text-muted">Przed poprawną odpowiedzią jest puste pole, więc na kartce będzie ona miała literę {LETTERS[printed]}.</p>
      )}
      {marked !== null && note && (
        <p className="text-muted">W kluczu jest też dopisek: „{note}”. Zniknie, gdy zaznaczysz inną odpowiedź.</p>
      )}
    </fieldset>
  );
}

function TrueFalse({ answer, onChange }: { answer: string; onChange: (answer: string) => void }) {
  const name = useId();
  const now = /^\s*p/i.test(answer) ? "Prawda" : /^\s*f/i.test(answer) ? "Fałsz" : "";
  return (
    <fieldset className="text-sm">
      <legend className="mb-1">Zdanie jest</legend>
      <div className="flex gap-4">
        {[
          ["Prawda", "prawdziwe"],
          ["Fałsz", "fałszywe"],
        ].map(([value, label]) => (
          <label key={value} className="flex min-h-8 cursor-pointer items-center gap-1.5">
            <input type="radio" className="h-4 w-4 accent-[var(--ok)]" name={name} checked={now === value} onChange={() => onChange(value)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
