import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import {
  LETTERS,
  answerLines,
  excerpt,
  gradeLines,
  gradeNote,
  groupSuffix,
  metaLine,
  type SheetModel,
  type SheetTask,
  type SheetVariant,
} from "./sheet";

const WIDTH = 499; // szerokość treści na A4 przy marginesach 48 pt
const GREY = "#666666";

function writingLines(count: number): Content {
  return {
    canvas: Array.from({ length: count }, (_, i) => ({
      type: "line" as const,
      x1: 0,
      y1: 24 * (i + 1),
      x2: WIDTH,
      y2: 24 * (i + 1),
      lineWidth: 0.6,
      lineColor: "#9a9a9a",
      dash: { length: 1.5, space: 2 },
    })),
    margin: [0, 0, 0, 4],
  };
}

function taskBlock(t: SheetTask): Content {
  const parts: Content[] = [
    { text: [{ text: `Zadanie ${t.no}. `, bold: true }, { text: `(${t.points} pkt)`, color: GREY, fontSize: 10 }] },
    { text: t.content, margin: [0, 3, 0, 5] },
  ];
  if (t.options?.length) {
    parts.push({
      stack: t.options.map((o, i) => ({ text: `${LETTERS[i]}. ${o}`, margin: [0, 1, 0, 1] })),
      margin: [14, 0, 0, 2],
    });
  }
  if (t.type === "prawda-falsz") {
    parts.push({ text: "Zakreśl:   P (prawda)   /   F (fałsz)", margin: [14, 0, 0, 2] });
  }
  if (t.type === "obliczeniowe") {
    parts.push({ text: "Obliczenia:", color: GREY, fontSize: 10 });
  }
  const lines = answerLines(t.type);
  if (lines) parts.push(writingLines(lines));
  if (t.type === "obliczeniowe") {
    parts.push({ text: "Odpowiedź: ......................................................................", margin: [0, 6, 0, 0] });
  }
  return { stack: parts, unbreakable: true, margin: [0, 0, 0, 16] };
}

function studentContent(m: SheetModel): Content[] {
  return [
    {
      columns: [
        { text: "Imię i nazwisko: ....................................................", width: "*" },
        { text: "Klasa: ...............", width: "auto", margin: [10, 0, 0, 0] },
        { text: "Data: ....................", width: "auto", margin: [10, 0, 0, 0] },
      ],
      fontSize: 10,
      margin: [0, 0, 0, 22],
    },
    m.group
      ? {
          columns: [
            { text: m.title, style: "title", width: "*" },
            { text: `Grupa ${m.group}`, style: "group", width: "auto" },
          ],
        }
      : { text: m.title, style: "title" },
    { text: metaLine(m), style: "meta" },
    ...(m.instructions ? [{ text: m.instructions, italics: true, margin: [0, 0, 0, 14] } as Content] : []),
    ...m.tasks.map(taskBlock),
  ];
}

function keyContent(m: SheetModel): Content[] {
  const header: TableCell[] = [
    { text: "Nr", bold: true },
    { text: "Zadanie i oczekiwana odpowiedź", bold: true },
    { text: "Pkt", bold: true, alignment: "right" },
  ];
  const rows: TableCell[][] = m.key.map((r) => [
    { text: `${r.no}.` },
    {
      stack: [
        { text: excerpt(r.content), color: GREY, fontSize: 9 },
        { text: r.answer || "(brak klucza)", margin: [0, 2, 0, 0] },
      ],
    },
    { text: String(r.points), alignment: "right" },
  ]);
  const total: TableCell[] = [
    "",
    { text: "Razem", bold: true, alignment: "right" },
    { text: String(m.totalPoints), bold: true, alignment: "right" },
  ];
  return [
    { text: `Klucz odpowiedzi${groupSuffix(m)}`, style: "title" },
    { text: `${m.title}${m.subtitle ? ` · ${m.subtitle}` : ""}`, style: "meta" },
    {
      table: { headerRows: 1, dontBreakRows: true, widths: [28, "*", 34], body: [header, ...rows, total] },
      layout: "lightHorizontalLines",
    },
    ...(m.grades ? [gradeBlock(m)] : []),
  ];
}

/** Skala ocen pod kluczem: progi z profilu nauczyciela przeliczone na punkty tej klasówki. */
function gradeBlock(m: SheetModel): Content {
  const header: TableCell[] = [
    { text: "Ocena", bold: true },
    { text: "Próg", bold: true },
    { text: "Punkty", bold: true, alignment: "right" },
  ];
  const rows: TableCell[][] = gradeLines(m).map(([label, threshold, points]) => [
    { text: label },
    { text: threshold, color: GREY },
    { text: points, alignment: "right" },
  ]);
  return {
    stack: [
      { text: "Skala ocen", bold: true, fontSize: 13, margin: [0, 22, 0, 6] },
      { table: { headerRows: 1, widths: ["*", 110, 80], body: [header, ...rows] }, layout: "lightHorizontalLines" },
      { text: gradeNote(m), fontSize: 9, color: GREY, margin: [0, 6, 0, 0] },
    ],
    unbreakable: true,
  };
}

export function pdfDefinition(m: SheetModel, variant: SheetVariant): TDocumentDefinitions {
  return {
    info: {
      title: `${m.title}${groupSuffix(m)}${variant === "klucz" ? ": klucz odpowiedzi" : ""}`,
      creator: "Nauczyciel Plus",
    },
    pageSize: "A4",
    pageMargins: [48, 48, 48, 56],
    defaultStyle: { fontSize: 11, lineHeight: 1.2 },
    styles: {
      title: { fontSize: 18, bold: true, margin: [0, 0, 0, 4] },
      meta: { fontSize: 10, color: GREY, margin: [0, 0, 0, 16] },
      group: { fontSize: 14, bold: true, margin: [12, 4, 0, 0] },
    },
    footer: (current: number, total: number) => ({
      text: `${m.title}${groupSuffix(m)}${variant === "klucz" ? " · klucz" : ""} · strona ${current} z ${total}`,
      alignment: "center",
      fontSize: 8,
      color: "#888888",
      margin: [0, 20, 0, 0],
    }),
    content: variant === "klucz" ? keyContent(m) : studentContent(m),
  };
}

/** Tworzy plik PDF w przeglądarce. Biblioteka i czcionki ładują się dopiero przy pierwszym eksporcie. */
export async function sheetToPdf(m: SheetModel, variant: SheetVariant): Promise<Blob> {
  const [pdfMakeModule, vfsModule] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  // Moduł CommonJS: zależnie od bundlera API jest pod `default` albo bezpośrednio w module.
  type PdfMake = typeof pdfMakeModule;
  const pdfMake = ((pdfMakeModule as unknown as { default?: PdfMake }).default ?? pdfMakeModule) as PdfMake;
  const vfs = (vfsModule as { default?: unknown }).default ?? vfsModule;
  pdfMake.addVirtualFileSystem(vfs as Parameters<PdfMake["addVirtualFileSystem"]>[0]);
  return pdfMake.createPdf(pdfDefinition(m, variant)).getBlob();
}
