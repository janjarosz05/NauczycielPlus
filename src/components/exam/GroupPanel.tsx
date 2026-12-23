"use client";

import { useState } from "react";
import * as ops from "@/lib/exams/ops";
import { plural } from "@/lib/pl";
import type { Exam } from "@/lib/types";
import type { Up } from "./useGenerator";

/**
 * Grupy A i B. Grupę B tworzy aplikacja na kliknięcie nauczyciela: zmienia liczby tam, gdzie sama
 * umie policzyć klucz, przestawia odpowiedzi zadań zamkniętych, a resztę zostawia i mówi dlaczego.
 */
export function GroupPanel({ exam, up }: { exam: Exam; up: Up }) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const kept = ops.keptItems(exam).length;

  if (!exam.groupB) {
    return (
      <div className="space-y-3" data-testid="group-panel">
        <p>
          Grupa B dostaje inne liczby tam, gdzie aplikacja sama policzy klucz, i inną kolejność odpowiedzi w zadaniach
          zamkniętych.
        </p>
        <button type="button" className="btn-primary" disabled={kept === 0} onClick={() => up(ops.createGroupB)}>
          Utwórz grupę B
        </button>
      </div>
    );
  }

  const b = ops.groupBSummary(exam);
  const parts = [
    b.numbers > 0 && `inne liczby: ${b.numbers}`,
    b.options > 0 && `inna kolejność odpowiedzi: ${b.options}`,
    b.own > 0 && `Twoja wersja: ${b.own}`,
    b.same > 0 && `bez zmian: ${b.same}`,
  ].filter(Boolean);
  return (
    <div className="space-y-3" data-testid="group-panel">
      <p data-testid="group-b-summary">
        {parts.length ? `Grupa B: ${parts.join(" · ")}.` : "Grupa B jest pusta: dodaj zadania do klasówki."}
      </p>
      {b.same > 0 && (
        <p className="text-warn">
          {b.same} {plural(b.same, "zadanie jest takie samo", "zadania są takie same", "zadań jest takich samych")} w obu
          grupach. Przy każdym jest napisane dlaczego i możesz wpisać własną wersję.
        </p>
      )}
      <p className="text-muted">
        Wersję B zobaczysz na kartce (przełącznik A/B) i przy każdym zadaniu. Punkty są takie same w obu grupach, a nowe zadania od razu
        dostają wersję B.
      </p>
      {confirmRemove ? (
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Usunąć grupę B{b.own > 0 ? ` razem z Twoimi wersjami zadań (${b.own})` : ""}?
          </span>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              up(ops.removeGroupB);
              setConfirmRemove(false);
            }}
          >
            Tak, usuń grupę B
          </button>
          <button type="button" className="btn" onClick={() => setConfirmRemove(false)}>
            Anuluj
          </button>
        </div>
      ) : (
        <button type="button" className="btn" onClick={() => setConfirmRemove(true)}>
          Usuń grupę B
        </button>
      )}
    </div>
  );
}
