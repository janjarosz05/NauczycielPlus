"use client";

import { coverage, excerpt, type MaterialIndex } from "@/lib/exams/material";
import * as ops from "@/lib/exams/ops";
import { plural } from "@/lib/pl";
import type { Exam } from "@/lib/types";
import { MAX_FOCUS, type Gen } from "./useGenerator";

/**
 * Pokrycie tekstu lekcji: z których fragmentów są zadania w klasówce. Odcinek na fragment i to samo słowami;
 * fragmenty bez zadań można jednym kliknięciem oddać AI do ułożenia zadań.
 */
export function CoveragePanel({ exam, material, gen }: { exam: Exam; material: MaterialIndex; gen: Gen }) {
  const kept = coverage(
    ops.keptItems(exam).map((p) => p.draft),
    material,
  );
  const waiting = coverage(
    ops.pendingItems(exam).map((p) => p.draft),
    material,
  );
  const keptMissing = new Set(kept.uncovered.map((p) => p.index));
  const waitingMissing = new Set(waiting.uncovered.map((p) => p.index));
  const state = (i: number) => (!keptMissing.has(i) ? "kept" : !waitingMissing.has(i) ? "pending" : "none");
  const total = material.passages.length;
  const missing = kept.uncovered.filter((p) => waitingMissing.has(p.index));
  const asked = Math.min(missing.length, MAX_FOCUS);

  return (
    <div className="space-y-3 border-t-2 border-border pt-4" data-testid="coverage">
      <p>
        <strong className="font-bold">Tekst lekcji:</strong> zadania w klasówce sprawdzają {kept.covered} z {total}{" "}
        {plural(total, "fragmentu", "fragmentów", "fragmentów")}.
      </p>
      <div className="coverage-strip" aria-hidden>
        {material.passages.map((p) => (
          <span key={p.index} data-state={state(p.index)} data-tip={`Fragment ${p.index + 1}`} />
        ))}
      </div>
      {kept.uncovered.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-muted">Fragmenty bez zadań w klasówce ({kept.uncovered.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {kept.uncovered.map((p) => (
              <li key={p.index} className="text-muted">
                <span className="font-semibold text-foreground">Fragment {p.index + 1}</span>
                {!waitingMissing.has(p.index) && " (czeka propozycja)"}: {excerpt(p.text, 140)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {missing.length > 0 ? (
        <button type="button" className="btn w-full" disabled={gen.busy} onClick={() => void gen.generate(missing.map((p) => p.text))}>
          Poproś AI o {asked} {plural(asked, "zadanie", "zadania", "zadań")} z pominiętych fragmentów
        </button>
      ) : (
        kept.uncovered.length > 0 && (
          <p className="text-muted">Pozostałe fragmenty mają już propozycje, które czekają na Twoją decyzję.</p>
        )
      )}
    </div>
  );
}
