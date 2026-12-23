"use client";

import { useSaveFailed } from "@/lib/store";

/** Gdy przeglądarka nie zapisała zmian: jasny komunikat nad stroną zamiast cichej utraty pracy. */
export function SaveProblem() {
  const failed = useSaveFailed();
  if (!failed) return null;
  return (
    <div
      role="alert"
      data-testid="save-problem"
      className="notice notice-danger"
    >
      <strong>Przeglądarka nie zapisała ostatnich zmian.</strong> Zabrakło miejsca albo zapis jest zablokowany (np. okno
      prywatne). Nie zamykaj tej karty i pobierz to, nad czym pracujesz, do PDF albo Worda.
    </div>
  );
}
