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
      className="border-b border-red-300 bg-red-50 px-4 py-2 text-center text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100"
    >
      <strong>Przeglądarka nie zapisała ostatnich zmian.</strong> Zabrakło miejsca albo zapis jest zablokowany (np. okno
      prywatne). Nie zamykaj tej karty i pobierz to, nad czym pracujesz, do PDF albo Worda.
    </div>
  );
}
