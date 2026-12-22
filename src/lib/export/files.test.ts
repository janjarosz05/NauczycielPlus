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
import { SHEET_STYLES } from "./sheetStyle";
import { PPTX_FONT, THEMES, ownToTheme, type Theme } from "../themes";

/** Własny motyw nauczyciela: barwy szkoły, klasyczny krój i pasek z lewej. */
const SCHOOL = ownToTheme({
  id: "wlasny-szkola",
  name: "Barwy szkoły",
  base: { bg: "#FFFFFF", ink: "#1B1B3A", accent: "#003B8E", highlight: "#F2B705", cover: "#7A0019" },
  font: "serif",
  deco: "side",
});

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

  it("Word zachowuje nowe linie w poleceniu, treści i kluczu, a punkty mają przecinek", async () => {
    const text = "Źródło:\nAla ma kota.\nO kim mowa?";
    const e = {
      ...sampleExam(),
      instructions: "Pisz czytelnie.\nMasz 45 minut.",
      items: [ops.newOwnTask("a", draft(text, { points: 1.5, answer: "Definicja (1 pkt)\nPrzykład (0,5 pkt)" }))],
    };
    const { default: JSZip } = await import("jszip");
    const xml = async (variant: SheetVariant) =>
      (await JSZip.loadAsync(await Packer.toBuffer(docxDocument(buildSheet(e), variant)))).file("word/document.xml")!.async("string");
    const sheet = await xml("uczen");
    expect(sheet.match(/<w:br\/>/g)).toHaveLength(3);
    expect(sheet).toContain("/ 1,5 pkt");
    expect(sheet).toContain("Razem: 1,5 pkt");
    const key = await xml("klucz");
    expect(key.match(/<w:br\/>/g)).toHaveLength(1);
    expect(key).toContain(">1,5<");
    for (const variant of ["uczen", "klucz", "dostosowany"] as const) expect(JSON.stringify(pdfDefinition(buildSheet(e), variant))).not.toContain("1.5 pkt");
  });

  it("DOCX", async () => {
    const buf = await Packer.toBuffer(docxDocument(model, variant));
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    if (out) writeFileSync(join(out, `${variant}.docx`), buf);
  });
});

// Arkusz z każdym rodzajem zadania, żeby w każdym stylu było widać linie, kratkę, ramki i odpowiedzi ABCD.
const styled = ops.append(
  ops.saveEdit(
    ops.accept(ops.accept(sampleExam(), "b"), "c"),
    "a",
    draft("Oblicz: 12 · 3 + 4.", { type: "obliczeniowe", answer: "40", points: 4 }),
  ),
  [ops.newOwnTask("pf", draft("Fotosynteza zachodzi w chloroplastach.", { type: "prawda-falsz", answer: "Prawda", points: 1 }))],
);

describe.each(SHEET_STYLES)("eksport: styl wydruku $name", (style) => {
  const sheet = buildSheet({ ...styled, sheetStyle: style.id });

  it("arkusz ucznia jest w tym stylu, a klucz zawsze w klasycznym", () => {
    expect(sheet.style).toBe(style.id);
    const student = pdfDefinition(sheet, "uczen");
    const key = pdfDefinition(sheet, "klucz");
    expect(student.defaultStyle?.fontSize).toBe(style.fontSize);
    expect(student.pageMargins).toEqual([style.margin, style.margin, style.margin, style.margin + 8]);
    expect(key.defaultStyle?.fontSize).toBe(11);
    expect(key.pageMargins).toEqual([48, 48, 48, 56]);
    const text = JSON.stringify(student);
    // Linie do pisania są cienkie i jasne; styl z kratką ma zamiast nich kratkę.
    expect(text.includes('"lineColor":"#b4b4b4"')).toBe(style.answer === "lines");
    expect(text.includes('"dash"')).toBe(false);
    // Pole na zdobyte punkty jest przy każdym zadaniu, a u góry pole na sumę punktów i ocenę.
    expect(text).toContain(".......... / 4 pkt");
    expect(text).not.toContain("(4 pkt)");
    expect(text).toContain('"Punkty"');
    expect(text).toContain(`"/ ${sheet.totalPoints}"`);
    expect(text).toContain('"Ocena"');
  });

  it("PDF i DOCX powstają", async () => {
    const pdf = await pdfmake.createPdf(pdfDefinition(sheet, "uczen")).getBuffer();
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const docx = await Packer.toBuffer(docxDocument(sheet, "uczen"));
    expect(docx.subarray(0, 2).toString()).toBe("PK");
    if (out) {
      writeFileSync(join(out, `arkusz-${style.id}.pdf`), pdf);
      writeFileSync(join(out, `arkusz-${style.id}.docx`), docx);
    }
  });
});

describe("eksport: prezentacja", () => {
  async function deck(theme?: Theme) {
    const { default: Pptx } = await import("pptxgenjs");
    const { fillDeck } = await import("./pptx");
    const { buildDeck } = await import("./deck");
    const { samplePresentation, slideDraft } = await import("../presentations/fixtures");
    const pres = await import("../presentations/ops");
    let p = pres.approveOutline(samplePresentation());
    for (const o of p.outline) p = pres.addSlide(p, pres.newSlideProposal(`s-${o.id}`, o.id, slideDraft(o.title)));
    p = pres.acceptSlide(pres.acceptSlide(p, "s-o1"), "s-o3");
    const pptx = fillDeck(new Pptx(), buildDeck(p, theme));
    return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  }

  /** Wszystkie pliki XML ze slajdami i wzorcem, sklejone w jeden tekst. */
  async function slideXml(buf: Buffer) {
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files).filter((n) => /^ppt\/(slides|slideMasters|slideLayouts)\/[^/]+\.xml$/.test(n));
    return (await Promise.all(names.map((n) => zip.files[n].async("string")))).join("\n");
  }

  it("PPTX", async () => {
    const buf = await deck();
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    if (out) writeFileSync(join(out, "prezentacja.pptx"), buf);
  });

  /** Prezentacja z jednym slajdem w każdym układzie. */
  async function layoutDeck(theme?: Theme) {
    const { default: Pptx } = await import("pptxgenjs");
    const { fillDeck } = await import("./pptx");
    const { buildDeck } = await import("./deck");
    const { samplePresentation, slideDraft } = await import("../presentations/fixtures");
    const pres = await import("../presentations/ops");
    const drafts = [
      slideDraft("Droga do unii", { layout: "os-czasu", bullets: ["1385 | Unia w Krewie", "1413 | Unia horodelska", "1501 | Unia mielnicka", "1569 | Unia lubelska"] }),
      slideDraft("Skąd unia?", { layout: "schemat", bullets: ["Zagrożenie ze strony Moskwy", "Litwa szuka wsparcia", "Unia realna"] }),
      slideDraft("Dwa stany", { layout: "porownanie", bullets: ["Szlachta | Mieszczanie", "głosuje na sejmikach | nie ma głosu"] }),
      slideDraft("Źródło", { layout: "cytat", bullets: ["Nic nowego bez wspólnej zgody.", "źródło: konstytucja nihil novi, 1505", "O czyją zgodę chodzi?"] }),
      slideDraft("Quiz", { layout: "pytanie", bullets: ["Kiedy zawarto unię lubelską?", "1385", "✓ 1569", "1791"] }),
    ];
    let p = { ...samplePresentation(), title: "Unia lubelska", subject: "historia", outline: [] as ReturnType<typeof samplePresentation>["outline"] };
    drafts.forEach((d, i) => (p = pres.addOutlineItem(p, `o${i}`, { title: d.title, goal: "" }) as typeof p));
    p = pres.approveOutline(p) as typeof p;
    drafts.forEach((d, i) => (p = pres.acceptSlide(pres.addSlide(p, pres.newSlideProposal(`s${i}`, `o${i}`, d)), `s${i}`) as typeof p));
    return (await fillDeck(new Pptx(), buildDeck(p, theme)).write({ outputType: "nodebuffer" })) as Buffer;
  }

  it.each([undefined, SCHOOL])("PPTX z układami: zwykłe kształty, tabela i klucz tylko w notatkach", async (theme) => {
    const { default: JSZip } = await import("jszip");
    const buf = await layoutDeck(theme);
    const zip = await JSZip.loadAsync(buf);
    const slide = (n: number) => zip.files[`ppt/slides/slide${n}.xml`].async("string");
    const [timeline, chain, table, quote, quiz] = await Promise.all([2, 3, 4, 5, 6].map(slide));
    expect(timeline.match(/prst="ellipse"/g)).toHaveLength(4);
    expect(timeline).toContain("Unia lubelska");
    expect(chain.match(/<a:tailEnd type="triangle"/g)).toHaveLength(2);
    expect(chain.match(/prst="roundRect"/g)).toHaveLength(3);
    expect(table).toContain("<a:tbl>");
    expect(quote).toContain("„Nic nowego bez wspólnej zgody.”");
    expect(quiz).toContain("1569");
    for (const xml of [timeline, chain, table, quote, quiz]) {
      expect(xml).not.toContain("<p:pic>"); // żadnych obrazków: wszystko da się poprawić w PowerPoincie
      expect(xml).not.toMatch(/NaN|undefined/);
    }
    // Na slajdzie nie widać klucza ani znaku ✓. Klucz jest w notatkach prelegenta.
    expect(quiz).not.toMatch(/✓|Poprawna/);
    expect(await zip.files["ppt/notesSlides/notesSlide6.xml"].async("string")).toContain("Poprawna odpowiedź: B. 1569");
    if (out) writeFileSync(join(out, `prezentacja-uklady${theme ? "-szkola" : ""}.pptx`), buf);
  });

  it.each([...THEMES, SCHOOL])("PPTX w motywie $name ma jego kolory i krój pisma", async (theme) => {
    const buf = await deck(theme);
    const xml = await slideXml(buf);
    const hex = (c: string) => c.slice(1).toUpperCase();
    for (const key of ["paper", "ink", "accent", "cover", "onCover"] as const) expect(xml).toContain(hex(theme.colors[key]));
    expect(xml).toContain(`typeface="${PPTX_FONT[theme.font]}"`);
    // Kolory innych motywów nie przeciekają: tło slajdu tytułowego jest tylko z tego motywu.
    for (const other of THEMES) {
      if (other.colors.cover !== theme.colors.cover && !Object.values(theme.colors).includes(other.colors.cover))
        expect(xml).not.toContain(hex(other.colors.cover));
    }
    if (out) writeFileSync(join(out, `prezentacja-${theme.id}.pptx`), buf);
  });
});
