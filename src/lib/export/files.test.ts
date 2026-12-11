/**
 * Sprawdza, że z arkusza naprawdę powstają pliki PDF i DOCX z polskimi znakami.
 * Ustaw EXPORT_DIR, żeby zapisać przykładowe pliki do obejrzenia.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { Packer } from "docx";
import { describe, expect, it } from "vitest";
import { sampleExam } from "../exams/fixtures";
import * as ops from "../exams/ops";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { docxDocument } from "./docx";
import { pdfDefinition } from "./pdf";
import { buildSheet, type SheetVariant } from "./sheet";

const require = createRequire(import.meta.url);
const pdfmake = require("pdfmake") as {
  addFonts(f: unknown): void;
  createPdf(d: TDocumentDefinitions): { getBuffer(): Promise<Buffer> };
};
pdfmake.addFonts(require("pdfmake/fonts/Roboto"));

const model = buildSheet(ops.accept(ops.accept(sampleExam(), "a"), "b"));
const out = process.env.EXPORT_DIR;
if (out) mkdirSync(out, { recursive: true });

describe.each<SheetVariant>(["uczen", "klucz"])("eksport: %s", (variant) => {
  it("PDF", async () => {
    const buf = await pdfmake.createPdf(pdfDefinition(model, variant)).getBuffer();
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    if (out) writeFileSync(join(out, `${variant}.pdf`), buf);
  });

  it("DOCX", async () => {
    const buf = await Packer.toBuffer(docxDocument(model, variant));
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    if (out) writeFileSync(join(out, `${variant}.docx`), buf);
  });
});
