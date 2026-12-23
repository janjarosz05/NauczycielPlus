"use client";

import { useState } from "react";
import { downloadExam, type ExportFormat } from "@/lib/export/download";
import type { Group, SheetVariant } from "@/lib/export/sheet";
import type { Exam, TeacherProfile } from "@/lib/types";

export const fileId = (group: Group | undefined, variant: SheetVariant, format: ExportFormat) => `${group}-${variant}-${format}`;

/** Tworzenie plików z klasówki. */
export function useExamDownload(exam: Exam, profile: TeacherProfile) {
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function run(group: Group | undefined, variant: SheetVariant, format: ExportFormat) {
    setRunning(fileId(group, variant, format));
    setError("");
    try {
      await downloadExam(exam, variant, format, { group, gradeScale: profile.gradeScale, style: profile.sheetStyle });
    } catch (err) {
      console.error(err);
      setError("Nie udało się utworzyć pliku. Spróbuj jeszcze raz.");
    } finally {
      setRunning(null);
    }
  }
  return { running, error, run };
}
