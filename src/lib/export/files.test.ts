/**
 * Sprawdza, że z arkusza naprawdę powstają pliki PDF i DOCX z polskimi znakami.
 * Ustaw EXPORT_DIR, żeby zapisać przykładowe pliki do obejrzenia.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { Packer } from "docx";
import { describe, expect, it } from "vitest";
import { draft, sampleExam } from "../exams/fixtures";
import { DEFAULT_GRADE_SCALE } from "../exams/grades";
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

// Klasówka z grupami i skalą ocen, żeby pliki zawierały oznaczenie grupy i tabelę skali.
const exam = ops.createGroupB(
  ops.saveEdit(ops.accept(sampleExam(), "b"), "a", draft("Oblicz: 12 · 3 + 4.", { type: "obliczeniowe", answer: "40", points: 4 })),
);
const model = buildSheet(exam, { group: "B", gradeScale: DEFAULT_GRADE_SCALE });
const out = process.env.EXPORT_DIR;
if (out) mkdirSync(out, { recursive: true });

describe("eksport: model z grupą i skalą", () => {
  it("ma grupę B i skalę ocen", () => {
    expect(model.group).toBe("B");
    expect(model.grades?.rows).toHaveLength(6);
    expect(JSON.stringify(pdfDefinition(model, "klucz"))).toContain("Skala ocen");
    expect(JSON.stringify(pdfDefinition(model, "klucz"))).toContain("Klucz odpowiedzi · grupa B");
    expect(JSON.stringify(pdfDefinition(model, "uczen"))).toContain("Grupa B");
    expect(JSON.stringify(pdfDefinition(model, "uczen"))).not.toContain("Skala ocen");
  });
});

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

describe("eksport: prezentacja", () => {
  it("PPTX", async () => {
    const { default: Pptx } = await import("pptxgenjs");
    const { fillDeck } = await import("./pptx");
    const { buildDeck } = await import("./deck");
    const { samplePresentation, slideDraft } = await import("../presentations/fixtures");
    const pres = await import("../presentations/ops");
    let p = pres.approveOutline(samplePresentation());
    for (const o of p.outline) p = pres.addSlide(p, pres.newSlideProposal(`s-${o.id}`, o.id, slideDraft(o.title)));
    p = pres.acceptSlide(pres.acceptSlide(p, "s-o1"), "s-o3");
    const pptx = fillDeck(new Pptx(), buildDeck(p));
    const buf = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    if (out) writeFileSync(join(out, "prezentacja.pptx"), buf);
  });
});
