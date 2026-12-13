import type { Theme } from "../themes";
import type { Exam, Presentation } from "../types";
import { buildDeck, deckFileName } from "./deck";
import { saveBlob } from "./save";
import { buildSheet, fileName, type SheetOptions, type SheetVariant } from "./sheet";

export type ExportFormat = "pdf" | "docx";

/** Buduje arkusz z klasówki i pobiera go jako plik. Biblioteki ładują się dopiero tutaj. */
export async function downloadExam(exam: Exam, variant: SheetVariant, format: ExportFormat, opts: SheetOptions = {}) {
  const model = buildSheet(exam, opts);
  const blob =
    format === "pdf"
      ? await (await import("./pdf")).sheetToPdf(model, variant)
      : await (await import("./docx")).sheetToDocx(model, variant);
  saveBlob(blob, fileName(model, variant, format));
}

/** Buduje prezentację z zaakceptowanych slajdów i pobiera ją jako plik PPTX, w motywie widocznym w edytorze. */
export async function downloadPresentation(p: Presentation, theme?: Theme) {
  const model = buildDeck(p, theme);
  const blob = await (await import("./pptx")).deckToPptx(model);
  saveBlob(blob, deckFileName(model));
}
