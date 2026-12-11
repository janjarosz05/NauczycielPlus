import { buildSheet, fileName, type SheetVariant } from "./sheet";
import type { Exam } from "../types";

export type ExportFormat = "pdf" | "docx";

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Buduje arkusz z klasówki i pobiera go jako plik. Biblioteki ładują się dopiero tutaj. */
export async function downloadExam(exam: Exam, variant: SheetVariant, format: ExportFormat) {
  const model = buildSheet(exam);
  const blob =
    format === "pdf"
      ? await (await import("./pdf")).sheetToPdf(model, variant)
      : await (await import("./docx")).sheetToDocx(model, variant);
  saveBlob(blob, fileName(model, variant, format));
}
