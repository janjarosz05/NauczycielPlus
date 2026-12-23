"use client";

import { useId } from "react";
import { AiError } from "@/components/AiError";
import { Fold } from "@/components/Fold";
import { NumberField } from "@/components/NumberField";
import { MATERIAL_MAX, type MaterialIndex } from "@/lib/exams/material";
import { plural } from "@/lib/pl";
import { TASK_TYPE_LABELS, type Exam, type TaskType } from "@/lib/types";
import { askLabel, type Gen, type Up } from "./useGenerator";

/** Nazwa typu bez dopisku w nawiasie: „Zamknięte (ABCD)” to na liście po prostu „Zamknięte”. */
export const shortType = (t: TaskType) => TASK_TYPE_LABELS[t].replace(/ \(.*\)$/, "");

/** Krok 1: o czym jest klasówka i prośba do AI. Rzadsze ustawienia przychodzą z profilu i czekają zwinięte. */
export function TopicStep({ exam, up, gen, material, onOwn }: { exam: Exam; up: Up; gen: Gen; material: MaterialIndex | null; onOwn: () => void }) {
  const field = (key: "subject" | "level") => (e: React.ChangeEvent<HTMLInputElement>) => up((x) => ({ ...x, [key]: e.target.value }));
  const hint = [
    exam.subject,
    exam.level,
    gen.activeTypes.map((t) => shortType(t).toLowerCase()).join(", ") || "brak typów zadań",
    exam.durationMin ? `${exam.durationMin} min` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const toggle = (t: TaskType) => gen.setTypes(gen.activeTypes.includes(t) ? gen.activeTypes.filter((x) => x !== t) : [...gen.activeTypes, t]);
  return (
    <div className="space-y-4">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void gen.generate();
        }}
      >
        <label className="block font-semibold">
          Temat
          <input
            className="input mt-1 font-normal"
            placeholder="np. unia lubelska"
            value={exam.topic}
            onChange={(e) => up((x) => ({ ...x, topic: e.target.value }))}
          />
        </label>
        <label className="flex items-center justify-between gap-3 font-semibold">
          Ile propozycji?
          <NumberField min={1} max={20} className="input max-w-20 text-center font-normal" value={gen.count} onChange={(n) => gen.setCount(n ?? gen.count)} />
        </label>
        <button className={`${gen.hasItems ? "btn-primary" : "btn-go"} w-full`} disabled={gen.busy || !gen.ready || gen.activeTypes.length === 0}>
          {gen.busy ? "AI przygotowuje propozycje…" : askLabel(Boolean(material), gen.hasItems)}
        </button>
      </form>
      {!gen.ready && <p className="text-muted">Wpisz temat albo wklej tekst lekcji, a AI przygotuje propozycje.</p>}
      {gen.activeTypes.length === 0 && <p className="text-warn">Zaznacz co najmniej jeden typ zadań w „Więcej ustawień”.</p>}
      {gen.error && <AiError message={gen.error} onRetry={gen.retry} disabled={gen.busy} />}

      <div>
        <MaterialFold exam={exam} up={up} material={material} />
        <Fold title="Więcej ustawień" hint={hint} testId="exam-more">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              Przedmiot
              <input className="input mt-1" value={exam.subject} onChange={field("subject")} />
            </label>
            <label className="block">
              Klasa / poziom
              <input className="input mt-1" value={exam.level} onChange={field("level")} />
            </label>
          </div>
          <label className="flex items-center justify-between gap-3">
            Czas na klasówkę (min)
            <NumberField min={0} allowEmpty className="input max-w-24 text-center" value={exam.durationMin} onChange={(n) => up((x) => ({ ...x, durationMin: n }))} />
          </label>
          <label className="block">
            Polecenie dla uczniów (drukowane pod tytułem)
            <textarea
              className="input mt-1 min-h-20"
              placeholder="np. Pisz czytelnie. W zadaniach zamkniętych zaznacz jedną odpowiedź."
              value={exam.instructions}
              onChange={(e) => up((x) => ({ ...x, instructions: e.target.value }))}
            />
          </label>
          <fieldset>
            <legend className="mb-1">Typy zadań</legend>
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
              <label key={t} className="flex min-h-10 cursor-pointer items-center gap-2.5">
                <input type="checkbox" className="h-5 w-5 accent-[var(--act)]" checked={gen.activeTypes.includes(t)} onChange={() => toggle(t)} />
                {TASK_TYPE_LABELS[t]}
              </label>
            ))}
          </fieldset>
        </Fold>
      </div>

      {!gen.hasItems && (
        <button type="button" className="btn w-full" onClick={onOwn}>
          Bez AI: piszę zadania po swojemu
        </button>
      )}
    </div>
  );
}

/**
 * Tekst lekcji: nauczyciel wkleja to, z czego uczniowie się uczyli, a AI układa zadania tylko z tego.
 * Domyślnie zwinięty (klasówka z samego tematu też działa); z tekstem otwiera się sam.
 */
function MaterialFold({ exam, up, material }: { exam: Exam; up: Up; material: MaterialIndex | null }) {
  const helpId = useId();
  const text = exam.material ?? "";
  const n = material?.passages.length ?? 0;
  const fragments = `${n} ${plural(n, "fragment", "fragmenty", "fragmentów")}`;
  return (
    <Fold
      title="Tekst lekcji"
      hint={material ? `${fragments} · zadania tylko z tego tekstu` : "wklej fragment podręcznika, a zadania będą tylko z niego"}
      open={Boolean(material)}
      testId="exam-material"
    >
      <p id={helpId}>
        Fragment podręcznika, notatka albo źródło. Przy każdym zadaniu zobaczysz zdanie, z którego powstało, a aplikacja sprawdzi, czy
        ono naprawdę jest w tekście.
      </p>
      <textarea
        className="input min-h-44 leading-relaxed"
        aria-label="Tekst lekcji"
        aria-describedby={helpId}
        maxLength={MATERIAL_MAX}
        placeholder="np. W 1569 r. na sejmie w Lublinie Korona Królestwa Polskiego i Wielkie Księstwo Litewskie zawarły unię realną…"
        value={text}
        onChange={(e) => up((x) => ({ ...x, material: e.target.value }))}
      />
      <p className="text-sm text-muted tabular-nums" data-testid="material-count">
        {text.length.toLocaleString("pl-PL")} z {MATERIAL_MAX.toLocaleString("pl-PL")} znaków
        {material ? ` · ${fragments} (akapit to fragment)` : ""}. Tekst trafia do AI tylko z prośbą o zadania.
      </p>
    </Fold>
  );
}
