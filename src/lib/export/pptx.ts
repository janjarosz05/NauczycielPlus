import type PptxGenJS from "pptxgenjs";
import { PPTX_FONT, themeOf, type Theme } from "../themes";
import type { DeckModel } from "./deck";

// Slajd 16:9 w calach.
const SLIDE_W = 13.333;
const SLIDE_H = 7.5;

/** Kolor w zapisie PPTX: bez znaku #. */
const hex = (color: string) => color.replace("#", "").toUpperCase();

/**
 * Rozmiary pisma. Calibri jest wąski, pozostałe kroje są szersze,
 * więc dostają trochę mniejsze litery, żeby na slajdzie mieściło się tyle samo tekstu.
 */
const sizes = (t: Theme) =>
  t.font === "sans" ? { cover: 44, sub: 22, title: 32, body: 24, foot: 11 } : { cover: 40, sub: 20, title: 30, body: 22, foot: 11 };

/** Wypełnia prezentację slajdami. Wydzielone, żeby dało się to przetestować poza przeglądarką. */
export function fillDeck(pptx: PptxGenJS, m: DeckModel) {
  const theme = themeOf(m.theme);
  const c = theme.colors;
  const font = PPTX_FONT[theme.font];
  const size = sizes(theme);
  const [paper, ink, muted, accent] = [c.paper, c.ink, c.muted, c.accent].map(hex);

  pptx.layout = "LAYOUT_WIDE"; // 13,33 x 7,5 cala (16:9)
  pptx.title = m.title;
  pptx.company = "Nauczyciel Plus";

  // Ozdoba slajdu z treścią zależy od motywu: pasek u góry, belka pod tytułem albo pasek z lewej.
  const deco =
    theme.deco === "band"
      ? { rect: { x: 0, y: 0, w: SLIDE_W, h: 1.5, fill: { color: accent } } }
      : theme.deco === "side"
        ? { rect: { x: 0, y: 0, w: 0.3, h: SLIDE_H, fill: { color: accent } } }
        : { rect: { x: 0, y: 0, w: SLIDE_W, h: 0.12, fill: { color: accent } } };
  const left = theme.deco === "side" ? 0.85 : 0.6;

  pptx.defineSlideMaster({
    title: "TRESC",
    background: { color: paper },
    objects: [
      deco,
      ...(theme.deco === "side" ? [{ rect: { x: left, y: 1.5, w: 1.3, h: 0.07, fill: { color: hex(c.highlight) } } }] : []),
      { text: { text: m.title, options: { x: left, y: 6.95, w: 10, h: 0.35, fontSize: size.foot, color: muted, fontFace: font } } },
    ],
    slideNumber: { x: 12.2, y: 6.95, w: 0.6, h: 0.35, fontSize: size.foot, color: muted, fontFace: font },
  });

  // Slajd tytułowy powstaje z ustawień prezentacji, nie z AI.
  const cover = pptx.addSlide();
  cover.background = { color: hex(c.cover) };
  cover.addText(m.title, {
    x: 0.8, y: 2.3, w: 11.7, h: 1.6, fontSize: size.cover, bold: true, color: hex(c.onCover), fontFace: font, valign: "bottom",
  });
  if (theme.deco !== "stripe") {
    cover.addShape("rect", { x: 0.8, y: 4.0, w: 1.6, h: 0.08, fill: { color: hex(c.highlight) } });
  }
  if (m.subtitle) {
    cover.addText(m.subtitle, {
      x: 0.8, y: theme.deco === "stripe" ? 4.05 : 4.2, w: 11.7, h: 0.6, fontSize: size.sub, color: hex(c.onCoverSoft), fontFace: font,
    });
  }

  const titleColor = theme.deco === "band" ? hex(c.onAccent) : theme.deco === "side" ? accent : ink;
  const titleY = theme.deco === "band" ? 0.25 : 0.45;
  const bodyY = theme.deco === "stripe" ? 1.7 : 1.85;
  for (const s of m.slides) {
    const slide = pptx.addSlide({ masterName: "TRESC" });
    slide.addText(s.title, {
      x: left, y: titleY, w: 12.7 - left, h: 1.0, fontSize: size.title, bold: true, color: titleColor, fontFace: font, valign: "middle",
    });
    if (s.bullets.length) {
      slide.addText(
        s.bullets.map((b) => ({ text: b, options: { bullet: { indent: 22 }, breakLine: true } })),
        { x: left + 0.15, y: bodyY, w: 12.5 - left, h: 6.6 - bodyY, fontSize: size.body, color: ink, fontFace: font, valign: "top", paraSpaceAfter: 14 },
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
