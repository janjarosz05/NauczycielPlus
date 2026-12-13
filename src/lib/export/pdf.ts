import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import {
  LETTERS,
  excerpt,
  gradeLines,
  gradeNote,
  groupSuffix,
  metaLine,
  type SheetModel,
  type SheetTask,
  type SheetVariant,
} from "./sheet";
import { DEFAULT_SHEET_STYLE, GRID_PT, gridRowsFor, sheetStyleOf, writingLinesFor, type SheetStyle } from "./sheetStyle";

const A4_WIDTH = 595.28;
const GREY = "#666666";
const RULE = "#9a9a9a";
/** Odstęp treści od ramki zadania (styl „Z ramkami”). */
const FRAME_PAD = 8;

/** Szerokość treści na stronie przy marginesach danego stylu. */
const contentWidth = (st: SheetStyle) => A4_WIDTH - 2 * st.margin;

function writingLines(count: number, width: number, st: SheetStyle): Content {
  return {
    canvas: Array.from({ length: count }, (_, i) => ({
      type: "line" as const,
      x1: 0,
      y1: st.lineGap * (i + 1),
      x2: width,
      y2: st.lineGap * (i + 1),
      lineWidth: 0.6,
      lineColor: RULE,
      dash: { length: 1.5, space: 2 },
    })),
    margin: [0, 0, 0, 4],
  };
}

/** Kratka 5 mm: pełne kratki, wyrównane do lewej. */
function gridArea(rows: number, width: number): Content {
  const cols = Math.floor(width / GRID_PT);
  const [w, h] = [cols * GRID_PT, rows * GRID_PT];
  const line = (x1: number, y1: number, x2: number, y2: number) => ({
    type: "line" as const,
    x1,
    y1,
    x2,
    y2,
    lineWidth: 0.4,
    lineColor: RULE,
  });
  return {
    canvas: [
      ...Array.from({ length: rows + 1 }, (_, r) => line(0, r * GRID_PT, w, r * GRID_PT)),
      ...Array.from({ length: cols + 1 }, (_, c) => line(c * GRID_PT, 0, c * GRID_PT, h)),
    ],
    margin: [0, 5, 0, 4],
  };
}

function taskBlock(t: SheetTask, st: SheetStyle): Content {
  const small = st.fontSize - 1;
  const width = contentWidth(st) - (st.frame ? 2 * FRAME_PAD + 2 : 0);
  const parts: Content[] = [
    st.frame
      ? {
          columns: [
            { text: `Zadanie ${t.no}.`, bold: true, width: "*" },
            { text: `.......... / ${t.points} pkt`, width: "auto", color: GREY },
          ],
        }
      : { text: [{ text: `Zadanie ${t.no}. `, bold: true }, { text: `(${t.points} pkt)`, color: GREY, fontSize: small }] },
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
    parts.push({ text: "Obliczenia:", color: GREY, fontSize: small });
  }
  const lines = writingLinesFor(t.type, st);
  if (lines) parts.push(st.answer === "grid" ? gridArea(gridRowsFor(t.type, st), width) : writingLines(lines, width, st));
  if (t.type === "obliczeniowe") {
    parts.push({ text: `Odpowiedź: ${dots(70, st.fontSize)}`, margin: [0, 6, 0, 0] });
  }
  if (!st.frame) return { stack: parts, unbreakable: true, margin: [0, 0, 0, st.taskGap] };
  return {
    table: { widths: ["*"], dontBreakRows: true, body: [[{ stack: parts, margin: [FRAME_PAD, FRAME_PAD, FRAME_PAD, FRAME_PAD] }]] },
    layout: {
      hLineWidth: () => 0.8,
      vLineWidth: () => 0.8,
      hLineColor: () => "#444444",
      vLineColor: () => "#444444",
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
    margin: [0, 0, 0, st.taskGap],
  };
}

/** Kropki do wpisania odpowiedzi: przy większym piśmie jest ich mniej, żeby linia miała tę samą długość. */
const dots = (count: number, fontSize: number) => ".".repeat(Math.round((count * 11) / fontSize));

function studentContent(m: SheetModel, st: SheetStyle): Content[] {
  const head = Math.max(10, st.fontSize - 3);
  return [
    {
      columns: [
        { text: `Imię i nazwisko: ${dots(47, head)}`, width: "*" },
        { text: `Klasa: ${dots(14, head)}`, width: "auto", margin: [10, 0, 0, 0] },
        { text: `Data: ${dots(18, head)}`, width: "auto", margin: [10, 0, 0, 0] },
      ],
      fontSize: head,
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
    ...m.tasks.map((t) => taskBlock(t, st)),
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
  // Styl wydruku dotyczy arkusza dla ucznia. Klucz zawsze wygląda tak samo.
  const st = variant === "klucz" ? DEFAULT_SHEET_STYLE : sheetStyleOf(m.style);
  const scale = st.fontSize / 11;
  return {
    info: {
      title: `${m.title}${groupSuffix(m)}${variant === "klucz" ? ": klucz odpowiedzi" : ""}`,
      creator: "Nauczyciel Plus",
    },
    pageSize: "A4",
    pageMargins: [st.margin, st.margin, st.margin, st.margin + 8],
    defaultStyle: { fontSize: st.fontSize, lineHeight: 1.2 },
    styles: {
      title: { fontSize: Math.round(18 * scale), bold: true, margin: [0, 0, 0, 4] },
      meta: { fontSize: st.fontSize - 1, color: GREY, margin: [0, 0, 0, 16] },
      group: { fontSize: Math.round(14 * scale), bold: true, margin: [12, 4, 0, 0] },
    },
    footer: (current: number, total: number) => ({
      text: `${m.title}${groupSuffix(m)}${variant === "klucz" ? " · klucz" : ""} · strona ${current} z ${total}`,
      alignment: "center",
      fontSize: 8,
      color: "#888888",
      margin: [0, 20, 0, 0],
    }),
    content: variant === "klucz" ? keyContent(m) : studentContent(m, st),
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
