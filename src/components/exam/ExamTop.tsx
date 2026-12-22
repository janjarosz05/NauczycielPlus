"use client";

import { useId } from "react";
import { AiError } from "@/components/AiError";
import { Fold } from "@/components/Fold";
import { NumberField } from "@/components/NumberField";
import { MATERIAL_MAX, type MaterialIndex } from "@/lib/exams/material";
import { plural } from "@/lib/pl";
import { TASK_TYPE_LABELS, type Exam, type TaskType } from "@/lib/types";
import { askLabel, type Gen, type Up } from "./useGenerator";

/**
 * Góra klasówki: tytuł, temat i jeden przycisk do AI. To wystarcza na start. Przedmiot i klasa
 * przychodzą z profilu, więc razem z resztą rzadszych ustawień czekają pod „Więcej ustawień”.
 */
export function ExamTop({ exam, up, gen, material }: { exam: Exam; up: Up; gen: Gen; material: MaterialIndex | null }) {
  const field = (key: "subject" | "level") => (e: React.ChangeEvent<HTMLInputElement>) =>
    up((x) => ({ ...x, [key]: e.target.value }));
  const typeNames = gen.activeTypes.map((t) => TASK_TYPE_LABELS[t].replace(/ \(.*\)$/, "").toLowerCase());
  const hint = [exam.subject, exam.level, typeNames.join(", ") || "brak typów zadań", exam.durationMin ? `${exam.durationMin} min` : ""]
    .filter(Boolean)
    .join(" · ");
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4" aria-label="Ustawienia klasówki">
      <input
        className="w-full bg-transparent font-display text-2xl font-bold outline-none sm:text-[1.75rem]"
        aria-label="Tytuł klasówki"
        placeholder="Tytuł klasówki"
        value={exam.title}
        onChange={(e) => up((x) => ({ ...x, title: e.target.value }))}
      />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void gen.generate();
        }}
      >
        <label className="block min-w-[min(100%,18rem)] flex-1 text-sm font-medium">
          Temat
          <input
            className="input mt-1"
            placeholder="np. ułamki zwykłe"
            value={exam.topic}
            onChange={(e) => up((x) => ({ ...x, topic: e.target.value }))}
          />
        </label>
        <label className="block w-28 text-sm font-medium">
          Ile propozycji?
          <NumberField min={1} max={20} className="input mt-1" value={gen.count} onChange={(n) => gen.setCount(n ?? gen.count)} />
        </label>
        <button className="btn-primary min-h-10" disabled={gen.busy || !gen.ready || gen.activeTypes.length === 0}>
          {gen.busy ? "AI przygotowuje propozycje…" : askLabel(Boolean(material), gen.hasItems)}
        </button>
      </form>
      {!gen.ready && <p className="text-sm text-muted">Wpisz temat albo wklej tekst lekcji, a AI przygotuje propozycje.</p>}
      {gen.activeTypes.length === 0 && (
        <p className="text-sm text-amber-700">Zaznacz co najmniej jeden typ zadań w „Więcej ustawień”.</p>
      )}
      {gen.error && <AiError message={gen.error} onRetry={gen.retry} disabled={gen.busy} />}
      <MaterialFold exam={exam} up={up} material={material} />
      <Fold title="Więcej ustawień" hint={hint} testId="exam-more">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_8rem]">
          <label className="block text-sm">
            Przedmiot
            <input className="input" value={exam.subject} onChange={field("subject")} />
          </label>
          <label className="block text-sm">
            Klasa / poziom
            <input className="input" value={exam.level} onChange={field("level")} />
          </label>
          <label className="block text-sm">
            Czas (min)
            <NumberField
              min={0}
              allowEmpty
              className="input"
              value={exam.durationMin}
              onChange={(n) => up((x) => ({ ...x, durationMin: n }))}
            />
          </label>
        </div>
        <label className="block text-sm">
          Polecenie dla uczniów (drukowane pod tytułem)
          <textarea
            className="input min-h-16"
            placeholder="np. Pisz czytelnie. W zadaniach zamkniętych zaznacz jedną odpowiedź."
            value={exam.instructions}
            onChange={(e) => up((x) => ({ ...x, instructions: e.target.value }))}
          />
        </label>
        <fieldset className="space-y-1">
          <legend className="text-sm">Typy zadań (domyślnie z Twojego profilu)</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
              <label key={t} className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={gen.activeTypes.includes(t)}
                  onChange={() =>
                    gen.setTypes(gen.activeTypes.includes(t) ? gen.activeTypes.filter((x) => x !== t) : [...gen.activeTypes, t])
                  }
                />
                {TASK_TYPE_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>
      </Fold>
    </section>
  );
}

/**
 * Tekst lekcji: nauczyciel wkleja to, z czego uczniowie się uczyli, a AI układa zadania tylko z tego.
 * Domyślnie zwinięty (klasówka z samego tematu działa jak dotąd); z tekstem otwiera się sam.
 */
function MaterialFold({ exam, up, material }: { exam: Exam; up: Up; material: MaterialIndex | null }) {
  const helpId = useId();
  const text = exam.material ?? "";
  const n = material?.passages.length ?? 0;
  const fragments = `${n} ${plural(n, "fragment", "fragmenty", "fragmentów")}`;
  return (
    <Fold
      title="Tekst lekcji"
      hint={material ? `${fragments} · zadania tylko z tego tekstu` : "opcjonalnie · wklej fragment podręcznika, a zadania będą tylko z niego"}
      open={Boolean(material)}
      testId="exam-material"
    >
      <p id={helpId} className="text-sm">
        Wklej tekst, z którego uczniowie się uczyli: fragment podręcznika, notatkę z lekcji albo źródło. AI ułoży zadania
        tylko z niego i przy każdym poda zdanie, z którego je wzięło. Logika sprawdzi, czy to zdanie naprawdę jest w
        tekście i czy daty, liczby i nazwy z zadania w nim są.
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
      <p className="text-xs text-muted tabular-nums" data-testid="material-count">
        {text.length.toLocaleString("pl-PL")} z {MATERIAL_MAX.toLocaleString("pl-PL")} znaków
        {material ? ` · ${fragments}: akapit to fragment, a długi akapit dzieli się na kilka` : ""}. Tekst zostaje w tej
        klasówce, a do AI trafia tylko z prośbą o zadania.
      </p>
    </Fold>
  );
}
