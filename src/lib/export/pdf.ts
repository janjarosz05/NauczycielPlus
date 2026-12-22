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
import { plPoints } from "../pl";
import { fitPages, probe } from "./fit";
import {
  ADAPTED_STYLE,
  DEFAULT_SHEET_STYLE,
  GRID_PT,
  MAX_TIGHTEN,
  TASK_GUIDE,
  gridRowsFor,
  sheetStyleOf,
  tightenStyle,
  writingLinesFor,
  type SheetStyle,
} from "./sheetStyle";

const A4_WIDTH = 595.28;
const GREY = "#666666";
const RULE = "#9a9a9a";
/** Linie do pisania: cienkie i jasne, żeby nie zagłuszały pisma ucznia. */
const WRITING_RULE = "#b4b4b4";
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
      lineWidth: 0.5,
      lineColor: WRITING_RULE,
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

/** Pole na punkty przy zadaniu: nauczyciel wpisuje zdobyte punkty, a suma jest szybciej policzona. */
const pointsField = (points: number) => `.......... / ${plPoints(points)} pkt`;

function taskBlock(t: SheetTask, st: SheetStyle): Content {
  const small = st.fontSize - 1;
  const width = contentWidth(st) - (st.frame ? 2 * FRAME_PAD + 2 : 0);
  const parts: Content[] = [
    {
      columns: [
        { text: `Zadanie ${t.no}.`, bold: true, width: "*" },
        { text: pointsField(t.points), width: "auto", color: GREY, fontSize: st.frame ? st.fontSize : small },
      ],
    },
    { text: t.content, margin: [0, 3, 0, st.adapted ? 4 : 5] },
  ];
  // Wersja dostosowana: jedno dosłowne polecenie, pogrubione (bez kursywy i podkreśleń).
  if (st.adapted) parts.push({ text: TASK_GUIDE[t.type], bold: true, margin: [0, 0, 0, 6] });
  if (t.options?.length) {
    const gap = st.adapted ? 4 : 1;
    parts.push({
      stack: t.options.map((o, i) => ({ text: [{ text: `${LETTERS[i]}. `, bold: st.adapted }, o], margin: [0, gap, 0, gap] })),
      margin: [14, 0, 0, 2],
    });
  }
  if (t.type === "prawda-falsz") {
    parts.push(
      st.adapted
        ? { text: [{ text: "P", bold: true }, " (prawda)          ", { text: "F", bold: true }, " (fałsz)"], margin: [14, 2, 0, 2] }
        : { text: "Zakreśl:   P (prawda)   /   F (fałsz)", margin: [14, 0, 0, 2] },
    );
  }
  if (t.type === "obliczeniowe" && !st.adapted) {
    parts.push({ text: "Obliczenia:", color: GREY, fontSize: small });
  }
  const lines = writingLinesFor(t.type, st, t.points);
  if (lines) parts.push(st.answer === "grid" ? gridArea(gridRowsFor(t.type, st, t.points), width) : writingLines(lines, width, st));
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

/** Pole na wynik w prawym górnym rogu: suma punktów i ocena, wpisywane przez nauczyciela. */
function scoreBox(m: SheetModel, st: SheetStyle): Content {
  const size = Math.max(10, st.fontSize - 2);
  const row = (label: string, right: string): TableCell[] => [
    { text: label, margin: [0, 5, 0, 5] },
    { text: right, color: GREY, alignment: "right", margin: [0, 5, 0, 5] },
  ];
  return {
    table: { widths: ["auto", Math.round(size * 5.5)], body: [row("Punkty", `/ ${plPoints(m.totalPoints)}`), row("Ocena", "")] },
    layout: {
      hLineWidth: () => 0.7,
      vLineWidth: () => 0.7,
      hLineColor: () => "#555555",
      vLineColor: () => "#555555",
      paddingLeft: () => 6,
      paddingRight: () => 6,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
    fontSize: size,
  };
}

function studentContent(m: SheetModel, st: SheetStyle): Content[] {
  const head = Math.max(10, st.fontSize - 3);
  const title: Content = m.group
    ? {
        columns: [
          { text: m.title, style: "title", width: "*" },
          { text: `Grupa ${m.group}`, style: "group", width: "auto" },
        ],
      }
    : { text: m.title, style: "title" };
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
    {
      columns: [{ stack: [title, { text: metaLine(m, { time: !st.adapted }), style: "meta" }], width: "*" }, { stack: [scoreBox(m, st)], width: "auto" }],
      columnGap: 16,
    },
    ...(m.instructions
      ? [{ text: m.instructions, italics: !st.adapted, margin: [0, 0, 0, st.adapted ? 16 : 14] } as Content]
      : []),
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
    { text: plPoints(r.points), alignment: "right" },
  ]);
  const total: TableCell[] = [
    "",
    { text: "Razem", bold: true, alignment: "right" },
    { text: plPoints(m.totalPoints), bold: true, alignment: "right" },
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

/** Styl pliku: klucz zawsze klasyczny, wersja dostosowana zawsze taka sama, arkusz ucznia w stylu klasówki. */
function styleFor(m: SheetModel, variant: SheetVariant, tighten: number): SheetStyle {
  if (variant === "klucz") return DEFAULT_SHEET_STYLE;
  if (variant === "dostosowany") return ADAPTED_STYLE;
  return tightenStyle(sheetStyleOf(m.style), tighten);
}

/**
 * Definicja pliku PDF. `tighten` (0–MAX_TIGHTEN) ściska arkusz ucznia, żeby oszczędzić kartkę;
 * wybiera go algorytm „mniej kartek” w sheetToPdf. Klucza i wersji dostosowanej nie ściska.
 */
export function pdfDefinition(m: SheetModel, variant: SheetVariant, tighten = 0): TDocumentDefinitions {
  const st = styleFor(m, variant, tighten);
  const scale = st.fontSize / 11;
  return {
    info: {
      title: `${m.title}${groupSuffix(m)}${variant === "klucz" ? ": klucz odpowiedzi" : ""}`,
      creator: "PoGodzinach",
    },
    pageSize: "A4",
    pageMargins: [st.margin, st.margin, st.margin, st.margin + 8],
    defaultStyle: { fontSize: st.fontSize, lineHeight: st.lineHeight ?? 1.2, characterSpacing: st.letterSpacing ?? 0 },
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

/**
 * Tworzy plik PDF w przeglądarce. Biblioteka i czcionki ładują się dopiero przy pierwszym eksporcie.
 * Arkusz ucznia przechodzi przez algorytm „mniej kartek” (fit.ts): gdy na ostatnią stronę spada tylko
 * końcówka, układamy go ciaśniej, o ile to oszczędza kartkę.
 */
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
  if (variant !== "uczen") return pdfMake.createPdf(pdfDefinition(m, variant)).getBlob();
  const { result } = await fitPages(async (tighten) => {
    const p = probe(pdfDefinition(m, variant, tighten));
    const result = await pdfMake.createPdf(p.def).getBlob();
    return { result, layout: p.layout() };
  }, MAX_TIGHTEN);
  return result;
}
