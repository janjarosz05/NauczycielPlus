"use client";

import { useId } from "react";
import { ANSWER_LETTERS, SLIDE_LIMITS, type SlideBody } from "@/lib/presentations/layouts";

interface Props<B extends SlideBody> {
  body: B;
  onChange: (body: B) => void;
}

/** Pola treści slajdu, inne w każdym układzie. Każde pole ma podpis, więc nie trzeba znać żadnego zapisu. */
export function SlideFields({ body, onChange }: Props<SlideBody>) {
  switch (body.layout) {
    case "os-czasu":
      return (
        <Rows
          legend="Wydarzenia, od najwcześniejszego"
          rows={body.events.map((e) => [e.date, e.label])}
          names={["Data", "Wydarzenie"]}
          placeholders={["np. 1569", "np. Unia lubelska"]}
          narrow
          max={SLIDE_LIMITS.maxChain}
          add="+ Dodaj wydarzenie"
          onChange={(rows) => onChange({ ...body, events: rows.map(([date, label]) => ({ date, label })) })}
        />
      );
    case "porownanie":
      return (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm">
              Lewa kolumna
              <input autoComplete="off" className="input" placeholder="np. Szlachta" value={body.left} onChange={(e) => onChange({ ...body, left: e.target.value })} />
            </label>
            <label className="block text-sm">
              Prawa kolumna
              <input autoComplete="off" className="input" placeholder="np. Mieszczanie" value={body.right} onChange={(e) => onChange({ ...body, right: e.target.value })} />
            </label>
          </div>
          <Rows
            legend="Wiersze porównania"
            rows={body.rows}
            names={[body.left.trim() || "Lewa kolumna", body.right.trim() || "Prawa kolumna"]}
            placeholders={["", ""]}
            max={SLIDE_LIMITS.maxRows}
            add="+ Dodaj wiersz"
            onChange={(rows) => onChange({ ...body, rows })}
          />
        </div>
      );
    case "cytat":
      return (
        <div className="space-y-2">
          <label className="block text-sm">
            Cytat
            <textarea className="input min-h-24" value={body.quote} onChange={(e) => onChange({ ...body, quote: e.target.value })} />
          </label>
          <label className="block text-sm">
            Skąd pochodzi
            <input autoComplete="off" className="input" placeholder="np. Konstytucja 3 maja, art. V, 1791" value={body.source} onChange={(e) => onChange({ ...body, source: e.target.value })} />
          </label>
          <label className="block text-sm">
            Pytanie do uczniów (opcjonalnie)
            <input autoComplete="off" className="input" placeholder="np. Kogo autor uważa za naród?" value={body.question} onChange={(e) => onChange({ ...body, question: e.target.value })} />
          </label>
        </div>
      );
    case "pytanie":
      return <QuestionFields body={body} onChange={onChange} />;
    default:
      return (
        <label className="block text-sm">
          {body.layout === "schemat" ? "Etapy po kolei (każdy w osobnej linii)" : "Punkty na slajdzie (każdy w osobnej linii)"}
          <textarea
            className="input min-h-28"
            value={body.items.join("\n")}
            onChange={(e) => onChange({ ...body, items: e.target.value.split("\n") })}
          />
        </label>
      );
  }
}

/** Dwa pola w wierszu: data i wydarzenie albo lewa i prawa strona porównania. */
function Rows(p: {
  legend: string;
  rows: [string, string][];
  names: [string, string];
  placeholders: [string, string];
  /** Pierwsze pole jest wąskie (data). */
  narrow?: boolean;
  max: number;
  add: string;
  onChange: (rows: [string, string][]) => void;
}) {
  const set = (i: number, k: 0 | 1, value: string) =>
    p.onChange(p.rows.map((r, j) => (j === i ? (k === 0 ? [value, r[1]] : [r[0], value]) : r)));
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm">{p.legend}</legend>
      {p.rows.map((r, i) => (
        <div key={i} className="flex items-center gap-1.5" data-testid="slide-row">
          <div className={p.narrow ? "w-20 shrink-0 sm:w-28" : "min-w-0 flex-1"}>
            <input autoComplete="off" className="input" aria-label={`${p.names[0]}, ${i + 1}`} placeholder={p.placeholders[0]} value={r[0]} onChange={(e) => set(i, 0, e.target.value)} />
          </div>
          <div className="min-w-0 flex-1">
            <input autoComplete="off" className="input" aria-label={`${p.names[1]}, ${i + 1}`} placeholder={p.placeholders[1]} value={r[1]} onChange={(e) => set(i, 1, e.target.value)} />
          </div>
          <button type="button" className="btn shrink-0" aria-label={`Usuń wiersz ${i + 1}`} onClick={() => p.onChange(p.rows.filter((_, j) => j !== i))}>
            ✗
          </button>
        </div>
      ))}
      {p.rows.length < p.max && (
        <button type="button" className="btn" onClick={() => p.onChange([...p.rows, ["", ""]])}>
          {p.add}
        </button>
      )}
    </fieldset>
  );
}

function QuestionFields({ body, onChange }: Props<Extract<SlideBody, { layout: "pytanie" }>>) {
  const name = useId();
  const { options, answer } = body;
  const remove = (i: number) =>
    onChange({ ...body, options: options.filter((_, j) => j !== i), answer: answer === i ? -1 : answer > i ? answer - 1 : answer });
  return (
    <div className="space-y-2">
      <label className="block text-sm">
        Pytanie
        <textarea className="input min-h-16" value={body.question} onChange={(e) => onChange({ ...body, question: e.target.value })} />
      </label>
      <fieldset className="space-y-1.5">
        <legend className="text-sm">{options.length ? "Odpowiedzi (kliknij literę poprawnej)" : "Bez odpowiedzi to pytanie otwarte, do rozmowy"}</legend>
        {options.map((o, i) => (
          <div key={i} className="flex items-center gap-1.5" data-testid="slide-row">
            <label className="letter">
              <input
                type="radio"
                name={name}
                checked={answer === i}
                onChange={() => onChange({ ...body, answer: i })}
                aria-label={`Poprawna odpowiedź ${ANSWER_LETTERS[i] ?? i + 1}`}
              />
              <span aria-hidden>{ANSWER_LETTERS[i] ?? i + 1}</span>
            </label>
            <div className="min-w-0 flex-1">
              <input
                autoComplete="off"
                className="input"
                aria-label={`Odpowiedź ${ANSWER_LETTERS[i] ?? i + 1}`}
                value={o}
                onChange={(e) => onChange({ ...body, options: options.map((x, j) => (j === i ? e.target.value : x)) })}
              />
            </div>
            <button type="button" className="btn shrink-0" aria-label={`Usuń odpowiedź ${ANSWER_LETTERS[i] ?? i + 1}`} onClick={() => remove(i)}>
              ✗
            </button>
          </div>
        ))}
        {options.length < SLIDE_LIMITS.maxOptions && (
          <button type="button" className="btn" onClick={() => onChange({ ...body, options: [...options, ""] })}>
            + Dodaj odpowiedź
          </button>
        )}
      </fieldset>
    </div>
  );
}
