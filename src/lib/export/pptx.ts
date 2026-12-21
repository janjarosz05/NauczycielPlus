import type PptxGenJS from "pptxgenjs";
import { readSlide } from "../presentations/layouts";
import {
  bodyArea, POINT_GAP, POINT_INDENT, pointsBox, SLIDE_H, SLIDE_W, slideShapes, titleBox, type ShapeText, type SlideShape,
} from "../presentations/shapes";
import { PPTX_FONT, type Theme } from "../themes";
import type { DeckModel } from "./deck";

/** Kolor w zapisie PPTX: bez znaku #. */
const hex = (color: string) => color.replace("#", "").toUpperCase();

/**
 * Rozmiary pisma na slajdzie tytułowym i w stopce. Calibri jest wąski, pozostałe kroje są szersze,
 * więc dostają trochę mniejsze litery. Tytuł i treść slajdu liczy presentations/shapes.ts, wspólnie z podglądem.
 */
const sizes = (t: Theme) => (t.font === "sans" ? { cover: 44, sub: 22, foot: 11 } : { cover: 40, sub: 20, foot: 11 });

/** Kształty slajdu z układem jako zwykłe obiekty PowerPointa: pola tekstowe, linie i tabela, które da się poprawić. */
function addShapes(slide: PptxGenJS.Slide, shapes: SlideShape[], fontFace: string) {
  // Marginesy podajemy w punktach (pola tekstowe) i w calach (komórki tabeli): tak chce biblioteka.
  const textOptions = (t: ShapeText) => ({
    fontSize: t.size, bold: t.bold ?? false, italic: t.italic ?? false, color: hex(t.color), fontFace,
    align: t.align ?? ("left" as const), valign: t.valign ?? ("top" as const),
  });
  for (const s of shapes) {
    if (s.type === "line") {
      slide.addShape("line", {
        x: Math.min(s.x1, s.x2), y: Math.min(s.y1, s.y2), w: Math.abs(s.x2 - s.x1), h: Math.abs(s.y2 - s.y1),
        flipH: s.x2 < s.x1, flipV: s.y2 < s.y1,
        line: { color: hex(s.color), width: s.lw, ...(s.arrow ? { endArrowType: "triangle" as const } : {}) },
      });
    } else if (s.type === "table") {
      slide.addTable(
        s.rows.map((r) => r.cells.map((t) => ({ text: t.text, options: { ...textOptions(t), fill: { color: hex(r.fill) }, margin: t.pad ?? 0.1 } }))),
        {
          x: s.x, y: s.y, w: s.w, colW: s.rows[0].cells.map(() => s.w / s.rows[0].cells.length), rowH: s.rows.map((r) => r.h),
          border: { type: "solid", pt: 1, color: hex(s.border) },
        },
      );
    } else {
      const box = {
        x: s.x, y: s.y, w: s.w, h: s.h,
        ...(s.fill ? { fill: { color: hex(s.fill) } } : {}),
        ...(s.stroke ? { line: { color: hex(s.stroke), width: s.lw ?? 1 } } : {}),
        ...(s.radius ? { rectRadius: s.radius } : {}),
      };
      const shape = s.ellipse ? "ellipse" : s.radius ? "roundRect" : "rect";
      if (s.text) slide.addText(s.text.text, { ...box, shape, ...textOptions(s.text), margin: (s.text.pad ?? 0) * 72 });
      else slide.addShape(shape, box);
    }
  }
}

/** Wypełnia prezentację slajdami. Wydzielone, żeby dało się to przetestować poza przeglądarką. */
export function fillDeck(pptx: PptxGenJS, m: DeckModel) {
  const theme = m.theme;
  const c = theme.colors;
  const font = PPTX_FONT[theme.font];
  const size = sizes(theme);
  const [paper, ink, muted, accent] = [c.paper, c.ink, c.muted, c.accent].map(hex);

  pptx.layout = "LAYOUT_WIDE"; // 13,33 x 7,5 cala (16:9)
  pptx.title = m.title;
  pptx.company = "PoGodzinach";

  // Ozdoba slajdu z treścią zależy od motywu: pasek u góry, belka pod tytułem albo pasek z lewej.
  const deco =
    theme.deco === "band"
      ? { rect: { x: 0, y: 0, w: SLIDE_W, h: 1.5, fill: { color: accent } } }
      : theme.deco === "side"
        ? { rect: { x: 0, y: 0, w: 0.3, h: SLIDE_H, fill: { color: accent } } }
        : { rect: { x: 0, y: 0, w: SLIDE_W, h: 0.12, fill: { color: accent } } };
  const left = bodyArea(theme).x;

  pptx.defineSlideMaster({
    title: "TRESC",
    background: { color: paper },
    objects: [
      deco,
      ...(theme.deco === "side" ? [{ rect: { x: left, y: 1.5, w: 1.3, h: 0.07, fill: { color: hex(c.highlight) } } }] : []),
      { text: { text: m.title, options: { x: left, y: 6.95, w: 10, h: 0.35, fontSize: size.foot, color: muted, fontFace: font, margin: 0 } } },
    ],
    slideNumber: { x: 12.2, y: 6.95, w: 0.6, h: 0.35, fontSize: size.foot, color: muted, fontFace: font },
  });

  // Slajd tytułowy powstaje z ustawień prezentacji, nie z AI.
  const cover = pptx.addSlide();
  cover.background = { color: hex(c.cover) };
  cover.addText(m.title, {
    x: 0.8, y: 2.3, w: 11.7, h: 1.6, fontSize: size.cover, bold: true, color: hex(c.onCover), fontFace: font, valign: "bottom", margin: 0,
  });
  if (theme.deco !== "stripe") {
    cover.addShape("rect", { x: 0.8, y: 4.0, w: 1.6, h: 0.08, fill: { color: hex(c.highlight) } });
  }
  if (m.subtitle) {
    cover.addText(m.subtitle, {
      x: 0.8, y: theme.deco === "stripe" ? 4.05 : 4.2, w: 11.7, h: 0.6, fontSize: size.sub, color: hex(c.onCoverSoft), fontFace: font, margin: 0,
    });
  }

  const titleColor = theme.deco === "band" ? hex(c.onAccent) : theme.deco === "side" ? accent : ink;
  // Tytuł, podpis i kształty zaczynają się w tej samej linii (bez domyślnego marginesu pola tekstowego).
  for (const s of m.slides) {
    const slide = pptx.addSlide({ masterName: "TRESC" });
    const { size: titleSize, ...titleArea } = titleBox(s.title, theme);
    slide.addText(s.title, {
      ...titleArea, fontSize: titleSize, bold: true, color: titleColor, fontFace: font, valign: "middle", margin: 0,
    });
    const drawing = slideShapes(s, theme);
    const body = readSlide(s);
    if (drawing) addShapes(slide, drawing.shapes, font);
    else if (body.layout === "punkty" && body.items.length) {
      const p = pointsBox(body.items, theme);
      slide.addText(
        body.items.map((b) => ({ text: b, options: { bullet: { indent: POINT_INDENT }, breakLine: true } })),
        { x: p.x, y: p.y, w: p.w, h: p.h, fontSize: p.size, color: ink, fontFace: font, valign: "top", paraSpaceAfter: POINT_GAP, margin: 0 },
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
