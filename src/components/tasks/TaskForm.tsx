"use client";

import { useId, useRef, useState } from "react";
import { Select } from "@/components/controls/Select";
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

const TYPES = (Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((value) => ({ value, label: TASK_TYPE_LABELS[value] }));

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
  const [empty, setEmpty] = useState(false);
  const content = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const set = (patch: Partial<TaskDraft>) => setD((cur) => withFields({ ...cur, ...patch }));
  // Kontrola patrzy na zadanie tak, jak zostanie zapisane, a nie na puste pola w formularzu.
  const ready = tidyTask(d);
  const checks = d.type === "zamkniete" && filledOptions(ready).length < 2 ? [] : checkTask(ready);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (d.content.trim()) return onSave(ready);
        setEmpty(true);
        content.current?.focus();
      }}
    >
      {allowTypeChange && (
        <div>
          <label htmlFor={`${id}-type`}>Typ zadania</label>
          <Select
            id={`${id}-type`}
            className="input mt-1"
            value={d.type}
            options={TYPES}
            // Klucz jednego typu nic nie znaczy w innym („B” w zadaniu otwartym), więc zaczyna się od nowa.
            onChange={(type) => set({ type, answer: "" })}
          />
        </div>
      )}
      <div>
        <label htmlFor={`${id}-content`}>Treść zadania</label>
        <textarea
          ref={content}
          id={`${id}-content`}
          className="input mt-1 min-h-28"
          aria-invalid={empty || undefined}
          aria-describedby={empty ? `${id}-empty` : undefined}
          value={d.content}
          onChange={(e) => {
            set({ content: e.target.value });
            setEmpty(false);
          }}
        />
        {empty && (
          <p id={`${id}-empty`} className="field-error">
            Wpisz treść zadania, bez niej nie ma czego zapisać.
          </p>
        )}
      </div>
      {d.type === "zamkniete" && <Options d={d} ready={ready} set={set} />}
      {d.type === "prawda-falsz" && <TrueFalse answer={d.answer} onChange={(answer) => set({ answer })} />}
      <div className="flex flex-wrap gap-3">
        {d.type !== "zamkniete" && d.type !== "prawda-falsz" && (
          <label className="block min-w-48 flex-1">
            Odpowiedź / klucz
            <textarea
              className="input mt-1"
              rows={1}
              value={d.answer}
              placeholder={ANSWER_HINT[d.type]}
              onChange={(e) => set({ answer: e.target.value })}
            />
          </label>
        )}
        {lockPoints ? (
          <p className="self-end pb-2 text-muted">Punkty: {plPoints(d.points)} (jak w grupie A)</p>
        ) : (
          <label className="block">
            Punkty
            <NumberField min={0} integer={false} step={1} className="mt-1" value={d.points} onChange={(n) => set({ points: n ?? 0 })} />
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
    <fieldset className="space-y-2">
      <legend className="mb-1">Odpowiedzi. Kliknij literę poprawnej, puste pola znikną.</legend>
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <label className="letter">
            <input
              type="radio"
              name={name}
              aria-label={`Poprawna: ${LETTERS[i]}`}
              checked={marked === i}
              onChange={() => set({ answer: LETTERS[i] })}
            />
            <span aria-hidden>{LETTERS[i]}</span>
          </label>
          <input
            autoComplete="off"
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
    <fieldset>
      <legend className="mb-1">Zdanie jest</legend>
      <div className="choices">
        {[
          ["Prawda", "prawdziwe"],
          ["Fałsz", "fałszywe"],
        ].map(([value, label]) => (
          <label key={value} className="choice">
            <input type="radio" name={name} checked={now === value} onChange={() => onChange(value)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
