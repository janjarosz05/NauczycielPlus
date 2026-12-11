import {
  AlignmentType,
  Document,
  Footer,
  HeadingLevel,
  type IParagraphOptions,
  LeaderType,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  WidthType,
} from "docx";
import { LETTERS, answerLines, excerpt, metaLine, type SheetModel, type SheetTask, type SheetVariant } from "./sheet";

// A4 z marginesami 2 cm, wymiary w twipach (1/20 pt).
const PAGE = { width: 11906, height: 16838, margin: 1134 };
const CONTENT = PAGE.width - 2 * PAGE.margin; // 9638
const GREY = "666666";

/** Linijka do pisania: tabulator z kropkowym wypełnieniem na całą szerokość. */
const writingLine = (): IParagraphOptions => ({
  tabStops: [{ type: TabStopType.RIGHT, position: CONTENT, leader: LeaderType.DOT }],
  spacing: { before: 200 },
  children: [new TextRun({ text: "\t", color: "9A9A9A" })],
});

function taskParagraphs(t: SheetTask): Paragraph[] {
  const parts: IParagraphOptions[] = [
    {
      spacing: { before: 280 },
      children: [
        new TextRun({ text: `Zadanie ${t.no}. `, bold: true }),
        new TextRun({ text: `(${t.points} pkt)`, color: GREY, size: 20 }),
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
    parts.push({ children: [new TextRun({ text: "Obliczenia:", color: GREY, size: 20 })] });
  }
  for (let i = 0; i < answerLines(t.type); i++) parts.push(writingLine());
  if (t.type === "obliczeniowe") {
    parts.push({
      spacing: { before: 200 },
      tabStops: [{ type: TabStopType.LEFT, position: 6000, leader: LeaderType.DOT }],
      children: [new TextRun("Odpowiedź: \t")],
    });
  }
  // Całe zadanie trzymamy na jednej stronie: każdy akapit "trzyma się" następnego.
  return parts.map((o, i) => new Paragraph({ ...o, keepNext: i < parts.length - 1, keepLines: true }));
}

function studentParagraphs(m: SheetModel): Paragraph[] {
  return [
    new Paragraph({
      spacing: { after: 360 },
      tabStops: [
        { type: TabStopType.LEFT, position: 5200, leader: LeaderType.DOT },
        { type: TabStopType.LEFT, position: 7400, leader: LeaderType.DOT },
        { type: TabStopType.RIGHT, position: CONTENT, leader: LeaderType.DOT },
      ],
      children: [new TextRun({ text: "Imię i nazwisko: \t Klasa: \t Data: \t", size: 20 })],
    }),
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(m.title)] }),
    new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: metaLine(m), color: GREY, size: 20 })] }),
    ...(m.instructions
      ? [new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: m.instructions, italics: true })] })]
      : []),
    ...m.tasks.flatMap(taskParagraphs),
  ];
}

const cell = (children: Paragraph[], width: number) =>
  new TableCell({ width: { size: width, type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 80, right: 80 }, children });

function keyChildren(m: SheetModel): (Paragraph | Table)[] {
  const widths = [700, CONTENT - 1500, 800];
  const right = (text: string, bold = false) =>
    new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text, bold })] });
  return [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun("Klucz odpowiedzi")] }),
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
  ];
}

export function docxDocument(m: SheetModel, variant: SheetVariant): Document {
  return new Document({
    creator: "Nauczyciel Plus",
    title: variant === "klucz" ? `${m.title}: klucz odpowiedzi` : m.title,
    styles: {
      default: { document: { run: { font: "Calibri", size: 22 } } },
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          next: "Normal",
          run: { size: 36, bold: true },
          paragraph: { spacing: { after: 60 } },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE.width, height: PAGE.height },
            margin: { top: PAGE.margin, right: PAGE.margin, bottom: PAGE.margin, left: PAGE.margin },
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
                    children: [`${m.title}${variant === "klucz" ? " · klucz" : ""} · strona `, PageNumber.CURRENT, " z ", PageNumber.TOTAL_PAGES],
                  }),
                ],
              }),
            ],
          }),
        },
        children: variant === "klucz" ? keyChildren(m) : studentParagraphs(m),
      },
    ],
  });
}

/** Tworzy plik DOCX (Word) w przeglądarce. */
export function sheetToDocx(m: SheetModel, variant: SheetVariant): Promise<Blob> {
  return Packer.toBlob(docxDocument(m, variant));
}
