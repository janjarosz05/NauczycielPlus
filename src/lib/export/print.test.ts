/**
 * Wydruk klasówki: wersja dostosowana i algorytm „mniej kartek”.
 * Pliki PDF układa tu prawdziwy pdfmake (ten sam co w przeglądarce), więc liczba stron jest prawdziwa.
 */
import { createRequire } from "node:module";
import { Packer } from "docx";
import JSZip from "jszip";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { describe, expect, it } from "vitest";
import { draft, sampleExam } from "../exams/fixtures";
import * as ops from "../exams/ops";
import type { Exam, TaskType } from "../types";
import { docxDocument } from "./docx";
import { SPILL, fitPages, probe, type Layout } from "./fit";
import { pdfDefinition } from "./pdf";
import { buildSheet, fileName, metaLine, type SheetModel } from "./sheet";
import { ADAPTED_STYLE, MAX_TIGHTEN, SHEET_STYLES, TASK_GUIDE, sheetStyleOf, tightenStyle, writingLinesFor } from "./sheetStyle";

const require = createRequire(import.meta.url);
const pdfmake = require("pdfmake") as {
  addFonts(f: unknown): void;
  createPdf(d: TDocumentDefinitions): { getBuffer(): Promise<Buffer> };
};
pdfmake.addFonts(require("pdfmake/fonts/Roboto"));

/** Układa dokument prawdziwym pdfmake i mówi, ile ma stron i ile ostatniej strony jest zapisane. */
async function measure(def: TDocumentDefinitions): Promise<Layout> {
  const p = probe(def);
  await pdfmake.createPdf(p.def).getBuffer();
  return p.layout();
}

/** Klasówka z samych zadań nauczyciela danego typu. */
function examOf(types: TaskType[], extra: Partial<Exam> = {}): Exam {
  const tasks = types.map((type, i) =>
    ops.newOwnTask(
      `t${i}`,
      draft(`Zadanie numer ${i + 1}: opisz własnymi słowami, jakie były skutki reform w tym okresie.`, {
        type,
        options: type === "zamkniete" ? ["pierwsza", "druga", "trzecia", "czwarta"] : undefined,
        answer: type === "zamkniete" ? "B" : "odpowiedź",
      }),
    ),
  );
  return { ...sampleExam(), items: tasks, ...extra };
}

const ALL_TYPES: TaskType[] = ["zamkniete", "prawda-falsz", "uzupelnianie", "otwarte", "obliczeniowe"];

describe("wersja dostosowana", () => {
  const sheet = buildSheet(examOf(ALL_TYPES));
  const adapted = pdfDefinition(sheet, "dostosowany");
  const text = JSON.stringify(adapted);

  it("ma większe pismo, interlinię 1,5 i trochę szersze odstępy między literami", () => {
    expect(adapted.defaultStyle).toMatchObject({ fontSize: 14, lineHeight: 1.5, characterSpacing: 0.4 });
    expect(pdfDefinition(sheet, "uczen").defaultStyle).toMatchObject({ fontSize: 11, lineHeight: 1.2, characterSpacing: 0 });
  });

  it("przy każdym zadaniu ma jedno jasne polecenie, pogrubione, bez kursywy", () => {
    for (const type of ALL_TYPES) expect(text).toContain(JSON.stringify(TASK_GUIDE[type]));
    expect(text).not.toContain('"italics":true');
    expect(JSON.stringify(pdfDefinition(sheet, "uczen"))).not.toContain(TASK_GUIDE.otwarte);
  });

  it("ma te same zadania i punkty, każde w ramce, ale bez czasu na kartce i bez oznaczenia wersji", () => {
    for (const t of sheet.tasks) {
      expect(text).toContain(JSON.stringify(t.content));
      expect(text).toContain(`.......... / ${t.points} pkt`);
    }
    expect(sheet.durationMin).toBe(45);
    expect(metaLine(sheet, { time: false })).not.toContain("Czas");
    expect(text).not.toContain("Czas: 45 min");
    expect(JSON.stringify(pdfDefinition(sheet, "uczen"))).toContain("Czas: 45 min");
    expect(text.toLowerCase()).not.toMatch(/dostosowan|dysleks|adhd|autyzm/);
    expect(ADAPTED_STYLE.frame).toBe(true);
  });

  it("polecenia to krótkie, dosłowne zdania", () => {
    for (const guide of Object.values(TASK_GUIDE))
      for (const sentence of guide.split(/(?<=\.)\s+/)) expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(10);
  });

  it("nie jest stylem do wyboru i nie zmienia nazw plików zwykłego arkusza", () => {
    expect(SHEET_STYLES.map((s) => s.id)).not.toContain(ADAPTED_STYLE.id);
    expect(fileName(sheet, "dostosowany", "pdf")).toBe("fotosynteza-sprawdzian-dostosowany.pdf");
    expect(fileName(sheet, "uczen", "pdf")).toBe("fotosynteza-sprawdzian.pdf");
  });

  it("w grupie B ma litery odpowiedzi i zadania grupy B, czyli ten sam klucz co zwykły arkusz grupy B", () => {
    const exam = ops.createGroupB(examOf(["zamkniete", "otwarte"]));
    const b = buildSheet(exam, { group: "B" });
    const adaptedB = JSON.stringify(pdfDefinition(b, "dostosowany"));
    for (const t of b.tasks) expect(adaptedB).toContain(JSON.stringify(t.content));
    expect(adaptedB).toContain("Grupa B");
  });

  it("powstaje jako PDF i jako Word z poleceniami, większym pismem i interlinią 1,5", async () => {
    const pdf = await pdfmake.createPdf(adapted).getBuffer();
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const docx = await Packer.toBuffer(docxDocument(sheet, "dostosowany"));
    const zip = await JSZip.loadAsync(docx);
    const body = await zip.files["word/document.xml"].async("string");
    const styles = await zip.files["word/styles.xml"].async("string");
    expect(body).toContain(TASK_GUIDE.otwarte);
    expect(body).not.toContain("Czas: 45 min");
    expect(styles).toContain('w:sz w:val="28"'); // 14 pkt
    expect(styles).toContain('w:line="360"'); // interlinia 1,5
    expect(styles).toContain("Verdana");
  });
});

describe("mniej kartek", () => {
  it("ściśnięty styl ma to samo pismo, mniej miejsca, ale nie mniej niż 3 linie (4 przy obliczeniach)", () => {
    for (const st of SHEET_STYLES) {
      expect(tightenStyle(st, 0)).toBe(st);
      for (let level = 1; level <= MAX_TIGHTEN; level++) {
        const t = tightenStyle(st, level);
        expect(t.fontSize).toBe(st.fontSize);
        expect(t.lines.otwarte).toBeGreaterThanOrEqual(3);
        expect(t.lines.obliczeniowe).toBeGreaterThanOrEqual(4);
        expect(t.lineGap).toBeGreaterThan(st.fontSize * 1.5);
        expect(t.lines.otwarte * t.lineGap + t.taskGap).toBeLessThanOrEqual(st.lines.otwarte * st.lineGap + st.taskGap);
      }
    }
  });

  it("ściśnięty arkusz nie zabiera miejsca zadaniom za dużo punktów", () => {
    const tight = tightenStyle(sheetStyleOf("klasyczny"), 2);
    expect(writingLinesFor("otwarte", tight, 1)).toBe(3);
    expect(writingLinesFor("otwarte", tight, 3)).toBe(4);
    expect(writingLinesFor("otwarte", tight, 10)).toBe(5); // nigdy więcej niż przed ściśnięciem
    expect(writingLinesFor("otwarte", sheetStyleOf("klasyczny"), 10)).toBe(5);
    expect(tightenStyle(tightenStyle(sheetStyleOf("klasyczny"), 1), 1).untightLines).toEqual({ otwarte: 5, obliczeniowe: 6 });
  });

  it("sonda mówi, ile stron ma arkusz i ile ostatniej strony jest zapisane", async () => {
    const one = await measure(pdfDefinition(buildSheet(examOf(["otwarte"])), "uczen"));
    expect(one.pages).toBe(1);
    expect(one.lastPageFill).toBeGreaterThan(0.1);
    expect(one.lastPageFill).toBeLessThan(0.5);
    const many = await measure(pdfDefinition(buildSheet(examOf(Array(12).fill("otwarte"))), "uczen"));
    expect(many.pages).toBeGreaterThan(2);
  });

  it("wybiera najmniej ściśnięty układ, który oszczędza kartkę, a gdy żaden nie oszczędza, zostawia zwykły", async () => {
    const fake = (layouts: Layout[]) => {
      const asked: number[] = [];
      return { asked, render: async (level: number) => (asked.push(level), { result: level, layout: layouts[level] }) };
    };
    const saves = fake([{ pages: 2, lastPageFill: 0.1 }, { pages: 2, lastPageFill: 0.05 }, { pages: 1, lastPageFill: 0.97 }]);
    expect((await fitPages(saves.render, 2)).tighten).toBe(2);
    const full = fake([{ pages: 2, lastPageFill: SPILL + 0.1 }]);
    expect((await fitPages(full.render, 2)).tighten).toBe(0);
    expect(full.asked).toEqual([0]);
    const never = fake([{ pages: 3, lastPageFill: 0.2 }, { pages: 3, lastPageFill: 0.1 }, { pages: 3, lastPageFill: 0.05 }]);
    const kept = await fitPages(never.render, 2);
    expect(kept.tighten).toBe(0);
    expect(kept.layout.pages).toBe(3);
  });

  it("na prawdziwym arkuszu: gdy na drugą stronę spada tylko końcówka, ciaśniejszy układ mieści go na jednej", async () => {
    // Szukamy liczby zadań, przy której zwykły układ ledwie wychodzi na drugą stronę.
    let spilled: { sheet: SheetModel; layout: Layout } | undefined;
    for (let n = 2; n <= 8 && !spilled; n++) {
      const sheet = buildSheet(examOf([...Array(n - 1).fill("otwarte"), "zamkniete"]));
      const layout = await measure(pdfDefinition(sheet, "uczen"));
      if (layout.pages === 2 && layout.lastPageFill < SPILL) spilled = { sheet, layout };
    }
    expect(spilled, "żadna liczba zadań nie dała arkusza, który ledwie wychodzi na drugą stronę").toBeDefined();
    const fitted = await fitPages(async (level) => {
      const layout = await measure(pdfDefinition(spilled!.sheet, "uczen", level));
      return { result: level, layout };
    }, MAX_TIGHTEN);
    expect(fitted.tighten).toBeGreaterThan(0);
    expect(fitted.layout.pages).toBe(1);
    // Pismo zostało to samo, zmieniło się tylko miejsce na pisanie i odstępy.
    expect(pdfDefinition(spilled!.sheet, "uczen", fitted.tighten).defaultStyle?.fontSize).toBe(sheetStyleOf("klasyczny").fontSize);
  });

  it("klucza i wersji dostosowanej nie ściska", () => {
    const sheet = buildSheet(examOf(["otwarte", "otwarte"]));
    expect(JSON.stringify(pdfDefinition(sheet, "dostosowany", 2))).toEqual(JSON.stringify(pdfDefinition(sheet, "dostosowany", 0)));
    expect(JSON.stringify(pdfDefinition(sheet, "klucz", 2))).toEqual(JSON.stringify(pdfDefinition(sheet, "klucz", 0)));
  });
});
