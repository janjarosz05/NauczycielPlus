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
