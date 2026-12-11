import type PptxGenJS from "pptxgenjs";
import type { DeckModel } from "./deck";

const ACCENT = "2F5D50";
const TEXT = "1C1C1A";
const MUTED = "6B6B66";
const FONT = "Calibri";

/** Wypełnia prezentację slajdami. Wydzielone, żeby dało się to przetestować poza przeglądarką. */
export function fillDeck(pptx: PptxGenJS, m: DeckModel) {
  pptx.layout = "LAYOUT_WIDE"; // 13,33 x 7,5 cala (16:9)
  pptx.title = m.title;
  pptx.company = "Nauczyciel Plus";

  pptx.defineSlideMaster({
    title: "TRESC",
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: "100%", h: 0.12, fill: { color: ACCENT } } },
      { text: { text: m.title, options: { x: 0.6, y: 6.95, w: 10, h: 0.35, fontSize: 11, color: MUTED, fontFace: FONT } } },
    ],
    slideNumber: { x: 12.2, y: 6.95, w: 0.6, h: 0.35, fontSize: 11, color: MUTED, fontFace: FONT },
  });

  // Slajd tytułowy powstaje z ustawień prezentacji, nie z AI.
  const cover = pptx.addSlide();
  cover.background = { color: ACCENT };
  cover.addText(m.title, {
    x: 0.8, y: 2.3, w: 11.7, h: 1.6, fontSize: 44, bold: true, color: "FFFFFF", fontFace: FONT, valign: "bottom",
  });
  if (m.subtitle) {
    cover.addText(m.subtitle, { x: 0.8, y: 4.05, w: 11.7, h: 0.6, fontSize: 22, color: "DCEBE5", fontFace: FONT });
  }

  for (const s of m.slides) {
    const slide = pptx.addSlide({ masterName: "TRESC" });
    slide.addText(s.title, {
      x: 0.6, y: 0.45, w: 12.1, h: 1.0, fontSize: 32, bold: true, color: TEXT, fontFace: FONT, valign: "middle",
    });
    if (s.bullets.length) {
      slide.addText(
        s.bullets.map((b) => ({ text: b, options: { bullet: { indent: 22 }, breakLine: true } })),
        { x: 0.75, y: 1.7, w: 11.9, h: 4.9, fontSize: 24, color: TEXT, fontFace: FONT, valign: "top", paraSpaceAfter: 14 },
      );
    }
    if (s.notes) slide.addNotes(s.notes);
  }
  return pptx;
}

/** Tworzy plik PPTX w przeglądarce. Biblioteka ładuje się dopiero przy pierwszym eksporcie. */
export async function deckToPptx(m: DeckModel): Promise<Blob> {
  const { default: Pptx } = await import("pptxgenjs");
  const pptx = fillDeck(new Pptx(), m);
  return (await pptx.write({ outputType: "blob" })) as Blob;
}
