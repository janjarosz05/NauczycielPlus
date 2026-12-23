"use client";

import { useState } from "react";
import { downloadPresentation } from "@/lib/export/download";
import type { Theme } from "@/lib/themes";
import type { Presentation } from "@/lib/types";

/** Pobranie PPTX. Ten sam stan dla przycisku w pasku i w kroku „Pobranie”. */
export function useDownload(p: Presentation, theme: Theme) {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  /** Zwraca fałsz, gdy pliku nie udało się utworzyć. */
  async function run() {
    setRunning(true);
    setError("");
    try {
      await downloadPresentation(p, theme);
      return true;
    } catch (err) {
      console.error(err);
      setError("Nie udało się utworzyć pliku. Spróbuj jeszcze raz.");
      return false;
    } finally {
      setRunning(false);
    }
  }

  return { running, error, run };
}
