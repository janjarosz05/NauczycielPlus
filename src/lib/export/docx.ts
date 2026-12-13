import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  HeightRule,
  type IParagraphOptions,
  LeaderType,
  LineRuleType,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  WidthType,
} from "docx";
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
import { DEFAULT_SHEET_STYLE, gridRowsFor, sheetStyleOf, writingLinesFor, type SheetStyle } from "./sheetStyle";

// A4, wymiary w twipach (1/20 pt). Klasyczny margines to 2 cm.
const PAGE = { width: 11906, height: 16838 };
const GREY = "666666";
/** Bok kratki 5 mm w twipach. */
const GRID = 283;
/** Odstęp treści od ramki zadania (styl „Z ramkami”). */
const FRAME_PAD = 140;

/** Margines strony w twipach: klasyczne 48 pt z PDF to w Wordzie 2 cm, pozostałe style w tej samej proporcji. */
const pageMargin = (st: SheetStyle) => Math.round((st.margin / 48) * 1134);
const contentWidth = (st: SheetStyle) => PAGE.width - 2 * pageMargin(st);
/** Wielkość pisma w połówkach punktu, jak chce Word. */
const half = (pt: number) => Math.round(pt * 2);

/** Linijka do pisania: tabulator z kropkowym wypełnieniem na całą szerokość. */
const writingLine = (width: number, st: SheetStyle): IParagraphOptions => ({
  tabStops: [{ type: TabStopType.RIGHT, position: width, leader: LeaderType.DOT }],
  spacing: { before: Math.max(40, Math.round((st.lineGap - st.fontSize * 1.27) * 20)) },
  children: [new TextRun({ text: "\t", color: "9A9A9A" })],
});

/** Kratka 5 mm: tabela z pustymi komórkami o stałej wysokości. */
function gridTable(rows: number, width: number, keepNext: boolean): Table {
  const cols = Math.floor(width / GRID);
  const line = { style: BorderStyle.SINGLE, size: 3, color: "9A9A9A" };
  return new Table({
    width: { size: cols * GRID, type: WidthType.DXA },
    columnWidths: Array.from({ length: cols }, () => GRID),
    layout: TableLayoutType.FIXED,
    borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
    rows: Array.from(
      { length: rows },
      (_, r) =>
        new TableRow({
          height: { value: GRID, rule: HeightRule.EXACT },
          cantSplit: true,
          children: Array.from(
            { length: cols },
            () =>
              new TableCell({
                width: { size: GRID, type: WidthType.DXA },
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    // Kratka trzyma się reszty zadania: ostatni rząd puszcza dopiero wtedy, gdy nic po nim nie ma.
                    keepNext: keepNext || r < rows - 1,
                    spacing: { before: 0, after: 0, line: 200, lineRule: LineRuleType.EXACT },
                  }),
                ],
              }),
          ),
        }),
    ),
  });
}

function taskChildren(t: SheetTask, st: SheetStyle): (Paragraph | Table)[] {
  const small = half(st.fontSize - 1);
  const width = contentWidth(st) - (st.frame ? 2 * FRAME_PAD : 0);
  type Part = IParagraphOptions | { grid: number };
  const parts: Part[] = [
    st.frame
      ? {
          tabStops: [{ type: TabStopType.RIGHT, position: width }],
          children: [
            new TextRun({ text: `Zadanie ${t.no}.`, bold: true }),
            new TextRun({ text: `\t.......... / ${t.points} pkt`, color: GREY }),
          ],
        }
      : {
          spacing: { before: Math.round(st.taskGap * 17.5) },
          children: [
            new TextRun({ text: `Zadanie ${t.no}. `, bold: true }),
            new TextRun({ text: `(${t.points} pkt)`, color: GREY, size: small }),
          ],
        },
    { spacing: { before: 60, after: 80 }, children: [new TextRun(t.content)] },
  ];
  t.options?.forEach((o, i) =>
    parts.push({ indent: { left: 280 }, spacing: { after: 20 }, children: [new TextRun(`${LETTERS[i]}. ${o}`)] }),
  );
  if (t.type === "prawda-falsz") {
    parts.push({ indent: { left: 280 }, children: [new TextRun("Zakreśl:   P (prawda)   /   F (fałsz)")] });
  }
  if (t.type === "obliczeniowe") {
    parts.push({ spacing: { after: st.answer === "grid" ? 80 : 0 }, children: [new TextRun({ text: "Obliczenia:", color: GREY, size: small })] });
  }
  const lines = writingLinesFor(t.type, st);
  if (lines && st.answer === "grid") parts.push({ grid: gridRowsFor(t.type, st) });
  else for (let i = 0; i < lines; i++) parts.push(writingLine(width, st));
  if (t.type === "obliczeniowe") {
    parts.push({
      spacing: { before: 200 },
      tabStops: [{ type: TabStopType.LEFT, position: Math.min(6000, width), leader: LeaderType.DOT }],
      children: [new TextRun("Odpowiedź: \t")],
    });
  }
  // Całe zadanie trzymamy na jednej stronie: każdy akapit "trzyma się" następnego.
  const blocks = parts.map((o, i) => {
    const more = i < parts.length - 1;
    return "grid" in o ? gridTable(o.grid, width, more) : new Paragraph({ ...o, keepNext: more, keepLines: true });
  });
  if (!st.frame) return blocks;
  const line = { style: BorderStyle.SINGLE, size: 6, color: "444444" };
  return [
    // Odstęp między ramkami: Word nie zna marginesu tabeli, więc robi go wąski pusty akapit.
    new Paragraph({ spacing: { before: 0, after: 0, line: Math.round(st.taskGap * 20), lineRule: LineRuleType.EXACT } }),
    new Table({
      width: { size: contentWidth(st), type: WidthType.DXA },
      columnWidths: [contentWidth(st)],
      layout: TableLayoutType.FIXED,
      borders: { top: line, bottom: line, left: line, right: line },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: contentWidth(st), type: WidthType.DXA },
              margins: { top: 100, bottom: 120, left: FRAME_PAD, right: FRAME_PAD },
              children: blocks,
            }),
          ],
        }),
      ],
    }),
  ];
}

function studentChildren(m: SheetModel, st: SheetStyle): (Paragraph | Table)[] {
  const width = contentWidth(st);
  const head = half(Math.max(10, st.fontSize - 3));
  return [
    new Paragraph({
      spacing: { after: 360 },
      tabStops: [
        { type: TabStopType.LEFT, position: Math.round(width * 0.54), leader: LeaderType.DOT },
        { type: TabStopType.LEFT, position: Math.round(width * 0.77), leader: LeaderType.DOT },
        { type: TabStopType.RIGHT, position: width, leader: LeaderType.DOT },
      ],
      children: [new TextRun({ text: "Imię i nazwisko: \t Klasa: \t Data: \t", size: head })],
    }),
    new Paragraph({
      heading: HeadingLevel.TITLE,
      tabStops: [{ type: TabStopType.RIGHT, position: width }],
      children: [
        new TextRun(m.title),
        ...(m.group ? [new TextRun({ text: `\tGrupa ${m.group}`, size: half((st.fontSize * 14) / 11) })] : []),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [new TextRun({ text: metaLine(m), color: GREY, size: half(st.fontSize - 1) })],
    }),
    ...(m.instructions
      ? [new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: m.instructions, italics: true })] })]
      : []),
    ...m.tasks.flatMap((t) => taskChildren(t, st)),
  ];
}

/** Szerokość treści klucza: klucz jest zawsze w stylu klasycznym. */
const CONTENT = contentWidth(DEFAULT_SHEET_STYLE);

const cell = (children: Paragraph[], width: number) =>
  new TableCell({ width: { size: width, type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 80, right: 80 }, children });

function keyChildren(m: SheetModel): (Paragraph | Table)[] {
  const widths = [700, CONTENT - 1500, 800];
  const right = (text: string, bold = false) =>
    new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text, bold })] });
  return [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Klucz odpowiedzi${groupSuffix(m)}`)] }),
    new Paragraph({
      spacing: { after: 240 },
      children: [new TextRun({ text: `${m.title}${m.subtitle ? ` · ${m.subtitle}` : ""}`, color: GREY, size: 20 })],
    }),
    new Table({
      width: { size: CONTENT, type: WidthType.DXA },
      columnWidths: widths,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            cell([new Paragraph({ children: [new TextRun({ text: "Nr", bold: true })] })], widths[0]),
            cell([new Paragraph({ children: [new TextRun({ text: "Zadanie i oczekiwana odpowiedź", bold: true })] })], widths[1]),
            cell([right("Pkt", true)], widths[2]),
          ],
        }),
        ...m.key.map(
          (r) =>
            new TableRow({
              cantSplit: true,
              children: [
                cell([new Paragraph(`${r.no}.`)], widths[0]),
                cell(
                  [
                    new Paragraph({ children: [new TextRun({ text: excerpt(r.content), color: GREY, size: 18 })] }),
                    new Paragraph({ spacing: { before: 40 }, children: [new TextRun(r.answer || "(brak klucza)")] }),
                  ],
                  widths[1],
                ),
                cell([right(String(r.points))], widths[2]),
              ],
            }),
        ),
        new TableRow({
          children: [
            cell([new Paragraph("")], widths[0]),
            cell([right("Razem", true)], widths[1]),
            cell([right(String(m.totalPoints), true)], widths[2]),
          ],
        }),
      ],
    }),
    ...(m.grades ? gradeChildren(m) : []),
  ];
}

/** Skala ocen pod kluczem: progi z profilu nauczyciela przeliczone na punkty tej klasówki. */
function gradeChildren(m: SheetModel): (Paragraph | Table)[] {
  const widths = [CONTENT - 4200, 2400, 1800];
  const bold = (text: string) => new Paragraph({ children: [new TextRun({ text, bold: true })] });
  const right = (text: string, isBold = false) =>
    new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text, bold: isBold })] });
  return [
    new Paragraph({
      spacing: { before: 440, after: 120 },
      keepNext: true,
      children: [new TextRun({ text: "Skala ocen", bold: true, size: 26 })],
    }),
    new Table({
      width: { size: CONTENT, type: WidthType.DXA },
      columnWidths: widths,
      rows: [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [cell([bold("Ocena")], widths[0]), cell([bold("Próg")], widths[1]), cell([right("Punkty", true)], widths[2])],
        }),
        ...gradeLines(m).map(
          ([label, threshold, points]) =>
            new TableRow({
              cantSplit: true,
              children: [
                cell([new Paragraph(label)], widths[0]),
                cell([new Paragraph({ children: [new TextRun({ text: threshold, color: GREY })] })], widths[1]),
                cell([right(points)], widths[2]),
              ],
            }),
        ),
      ],
    }),
    new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: gradeNote(m), color: GREY, size: 18 })] }),
  ];
}

export function docxDocument(m: SheetModel, variant: SheetVariant): Document {
  // Styl wydruku dotyczy arkusza dla ucznia. Klucz zawsze wygląda tak samo.
  const st = variant === "klucz" ? DEFAULT_SHEET_STYLE : sheetStyleOf(m.style);
  const margin = pageMargin(st);
  return new Document({
    creator: "Nauczyciel Plus",
    title: `${m.title}${groupSuffix(m)}${variant === "klucz" ? ": klucz odpowiedzi" : ""}`,
    styles: {
      default: { document: { run: { font: st.docxFont, size: half(st.fontSize) } } },
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          next: "Normal",
          run: { size: half((st.fontSize * 18) / 11), bold: true },
          paragraph: { spacing: { after: 60 } },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE.width, height: PAGE.height },
            margin: { top: margin, right: margin, bottom: margin, left: margin },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    size: 16,
                    color: "888888",
                    children: [
                      `${m.title}${groupSuffix(m)}${variant === "klucz" ? " · klucz" : ""} · strona `,
                      PageNumber.CURRENT,
                      " z ",
                      PageNumber.TOTAL_PAGES,
                    ],
                  }),
                ],
              }),
            ],
          }),
        },
        children: variant === "klucz" ? keyChildren(m) : studentChildren(m, st),
      },
    ],
  });
}

/** Tworzy plik DOCX (Word) w przeglądarce. */
export function sheetToDocx(m: SheetModel, variant: SheetVariant): Promise<Blob> {
  return Packer.toBlob(docxDocument(m, variant));
}
