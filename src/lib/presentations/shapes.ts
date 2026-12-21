/**
 * Geometria slajdów z układem: z treści robi listę prostych kształtów w calach (slajd 13,333 × 7,5).
 *
 * Te same kształty rysuje podgląd w przeglądarce (components/slides/SlideShapes.tsx) i plik PowerPoint
 * (export/pptx.ts, jako zwykłe pola tekstowe, linie i tabela do poprawiania). Dzięki temu nauczyciel
 * dostaje w pliku dokładnie to, co widział. Zwykłe punkty nie mają kształtów (to jedno pole tekstowe),
 * ale ich rozmiar i miejsce też liczymy tutaj (pointsBox), tak samo jak tytuł (titleBox).
 */
import { fit, safeMeasure, type Weight } from "../animation/render";
import type { Theme } from "../themes";
import type { SlideDraft } from "../types";
import { ANSWER_LETTERS, quoted, readSlide, type SlideBody } from "./layouts";

export const SLIDE_W = 13.333;
export const SLIDE_H = 7.5;
/** Odstęp linii w PowerPoincie i w podglądzie, w wielokrotnościach rozmiaru liter. */
export const LINE = 1.2;
/** Mniejszych liter nie widać z ostatniej ławki. */
const MIN_SIZE = 14;

export interface ShapeText {
  text: string;
  /** Rozmiar w punktach (1 cal = 72 pt), jak w PowerPoincie. */
  size: number;
  color: string;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center";
  valign?: "top" | "middle" | "bottom";
  /** Margines wewnętrzny w calach. */
  pad?: number;
}

export type SlideShape =
  | { type: "box"; x: number; y: number; w: number; h: number; ellipse?: boolean; radius?: number; fill?: string; stroke?: string; lw?: number; text?: ShapeText }
  /** Linia pozioma albo pionowa. Grot jest na końcu (x2, y2). */
  | { type: "line"; x1: number; y1: number; x2: number; y2: number; color: string; lw: number; arrow?: boolean }
  | { type: "table"; x: number; y: number; w: number; border: string; rows: { h: number; fill: string; cells: ShapeText[] }[] };

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Miejsce na treść pod tytułem. Zależy od ozdoby motywu (belka albo pasek z lewej). */
export function bodyArea(theme: Theme): Area {
  const x = theme.deco === "side" ? 0.85 : 0.6;
  const y = theme.deco === "stripe" ? 1.7 : 1.85;
  return { x, y, w: 12.7 - x, h: 6.6 - y };
}

interface Fitted {
  size: number;
  /** Wysokość tekstu w calach. */
  h: number;
  /** Tekst nie mieści się nawet najmniejszymi literami. */
  cut: boolean;
}

/**
 * Wspólny rozmiar liter dla kilku tekstów w polach tej samej szerokości i wysokości (w calach).
 * Miara jest ostrożna (szersza od zwykłych czcionek), bo na komputerze w szkole może nie być naszego kroju.
 */
function fitAll(texts: string[], w: number, h: number, max: number, weight: Weight = 400, min = MIN_SIZE): Fitted {
  const width = w * 72;
  for (let size = max; ; size -= 1) {
    const maxLines = Math.max(1, Math.floor((h * 72) / (size * LINE)));
    const fits = texts.map((t) => fit(t || " ", width, size, size, maxLines, weight, safeMeasure));
    const cut = fits.some((f) => f.cut);
    // Najdłuższe słowo też musi zmieścić się w jednej linii, inaczej PowerPoint przełamie je w połowie.
    const broken = texts.some((t) => t.split(/\s+/).some((word) => safeMeasure(word, size, weight) > width));
    if ((!cut && !broken) || size <= min) {
      return { size, h: (Math.max(...fits.map((f) => f.lines.length)) * size * LINE) / 72, cut };
    }
  }
}

export interface TextArea extends Area {
  /** Rozmiar liter w punktach. */
  size: number;
}

const wide = (t: Theme) => t.font !== "sans";

/** Tytuł slajdu. Długi dostaje mniejsze litery, żeby zmieścił się nad treścią. */
export function titleBox(title: string, theme: Theme): TextArea {
  const { x } = bodyArea(theme);
  const w = 12.7 - x;
  const h = 1;
  return { x, y: theme.deco === "band" ? 0.25 : 0.45, w, h, size: fitAll([title], w, h, wide(theme) ? 32 : 36, 700, 18).size };
}

/** Odstęp po punkcie i wcięcie tekstu za kropką, w punktach. */
export const POINT_GAP = 14;
export const POINT_INDENT = 22;

/** Lista punktów: największe litery, przy których wszystkie punkty mieszczą się pod tytułem. */
export function pointsBox(items: string[], theme: Theme): TextArea & { overflow: boolean } {
  const a = bodyArea(theme);
  const box = { x: a.x + 0.15, y: a.y, w: a.w - 0.35, h: a.h };
  const height = (size: number) =>
    items.reduce((sum, t) => sum + fitAll([t], box.w - POINT_INDENT / 72, 99, size, 400, size).h + POINT_GAP / 72, -POINT_GAP / 72);
  let size = wide(theme) ? 26 : 28;
  while (size > MIN_SIZE && height(size) > box.h) size -= 1;
  return { ...box, size, overflow: height(size) > box.h };
}

interface Ctx {
  a: Area;
  c: Theme["colors"];
  /** Pozostałe kroje są szersze od Calibri, więc zaczynają od trochę mniejszych liter. */
  k: number;
  out: SlideShape[];
  /** Coś się nie mieści. */
  overflow: boolean;
}

function timeline(b: Extract<SlideBody, { layout: "os-czasu" }>, x: Ctx) {
  const { a, c, k, out } = x;
  const n = b.events.length;
  const dates = b.events.map((e) => e.date);
  const labels = b.events.map((e) => e.label);
  const dot = (cx: number, cy: number): SlideShape => ({
    type: "box", x: cx - 0.14, y: cy - 0.14, w: 0.28, h: 0.28, ellipse: true, fill: c.highlight, stroke: c.paper, lw: 3,
  });

  // Dwa albo trzy wydarzenia: data nad osią, opis pod osią.
  if (n <= 3) {
    const slot = a.w / n;
    const w = slot - 0.4;
    const date = fitAll(dates, w, 1.1, Math.round(32 * k), 700);
    const label = fitAll(labels, w, a.h - date.h - 0.8, Math.round(24 * k));
    x.overflow ||= date.cut || label.cut;
    // Całość stoi trochę powyżej środka, żeby krótka oś nie wisiała pod samym tytułem.
    const top = a.y + Math.max(0, (a.h - date.h - 0.8 - label.h) * 0.4);
    const axis = top + date.h + 0.35;
    out.push({ type: "line", x1: a.x, y1: axis, x2: a.x + a.w, y2: axis, color: c.accent, lw: 4, arrow: true });
    b.events.forEach((e, i) => {
      const cx = a.x + slot * (i + 0.5);
      out.push(
        dot(cx, axis),
        { type: "box", x: cx - w / 2, y: top, w, h: date.h, text: { text: e.date, size: date.size, color: c.accent, bold: true, align: "center", valign: "bottom" } },
        { type: "box", x: cx - w / 2, y: axis + 0.45, w, h: Math.max(label.h, 0.4), text: { text: e.label, size: label.size, color: c.ink, align: "center" } },
      );
    });
    return;
  }

  // Więcej wydarzeń: na przemian nad osią i pod osią, jak chorągiewki. Każdy opis ma wtedy
  // miejsce na szerokość dwóch odstępów, więc litery zostają duże nawet przy sześciu datach.
  const gap = 0.25;
  // 0,14 to połowa kropki: pierwsza stoi równo z tytułem, a ostatni opis kończy się równo z osią.
  const step = (a.w + gap - 0.14) / (n + 1);
  const w = 2 * step - gap - 0.18;
  const axis = a.y + a.h / 2;
  const room = a.h / 2 - 0.35;
  const date = fitAll(dates, w, 0.9, Math.round(30 * k), 700);
  const label = fitAll(labels, w, room - date.h, Math.round(24 * k));
  x.overflow ||= date.cut || label.cut;
  const h = date.h + label.h;
  out.push({ type: "line", x1: a.x, y1: axis, x2: a.x + a.w, y2: axis, color: c.accent, lw: 4, arrow: true });
  b.events.forEach((e, i) => {
    const cx = a.x + 0.14 + step * i;
    const above = i % 2 === 0;
    const top = above ? axis - 0.35 - h : axis + 0.35;
    out.push(
      { type: "line", x1: cx, y1: above ? top : axis, x2: cx, y2: above ? axis : top + h, color: c.accent, lw: 1.5 },
      dot(cx, axis),
      { type: "box", x: cx + 0.18, y: top, w, h: date.h, text: { text: e.date, size: date.size, color: c.accent, bold: true } },
      { type: "box", x: cx + 0.18, y: top + date.h, w, h: label.h, text: { text: e.label, size: label.size, color: c.ink } },
    );
  });
}

function chain(b: Extract<SlideBody, { layout: "schemat" }>, x: Ctx) {
  const { a, c, k, out } = x;
  const n = b.items.length;
  const pad = 0.16;
  const gap = 0.62;
  const rowGap = 0.7;
  // Do 4 etapów w jednym rzędzie, więcej w dwóch, a długie teksty po 2 w rzędzie. Wygrywają większe litery.
  const layout = (perRow: number) => {
    const rows = Math.ceil(n / perRow);
    const w = (a.w - (perRow - 1) * gap) / perRow;
    const maxH = (a.h - (rows - 1) * rowGap) / rows;
    const f = fitAll(b.items, w - 2 * pad, maxH - 2 * pad, Math.round(28 * k), 700);
    return { perRow, rows, w, h: Math.min(maxH, Math.max(f.h + 2 * pad + 0.3, 1.3)), f };
  };
  const options = [...new Set([n <= 4 ? n : Math.ceil(n / 2), 2])].map(layout);
  const best = options.reduce((p, q) => ((p.f.cut && !q.f.cut) || (p.f.cut === q.f.cut && q.f.size > p.f.size) ? q : p));
  const { perRow, rows, w, h, f } = best;
  x.overflow ||= f.cut;
  const top = a.y + Math.max(0, (a.h - rows * h - (rows - 1) * rowGap) * 0.4);
  const boxes = b.items.map((_, i) => ({ x: a.x + (i % perRow) * (w + gap), y: top + Math.floor(i / perRow) * (h + rowGap) }));
  boxes.forEach((p, i) => {
    const text: ShapeText = { text: b.items[i], size: f.size, color: c.ink, bold: true, align: "center", valign: "middle", pad };
    out.push({ type: "box", ...p, w, h, radius: 0.12, fill: c.surface, stroke: c.accent, lw: 2, text });
    const next = boxes[i + 1];
    if (!next) return;
    const line = (x1: number, y1: number, x2: number, y2: number, arrow = false) =>
      out.push({ type: "line", x1, y1, x2, y2, color: c.accent, lw: 3, arrow });
    if (next.y === p.y) {
      line(p.x + w + 0.08, p.y + h / 2, next.x - 0.08, p.y + h / 2, true);
      return;
    }
    // Do następnego rzędu: w dół, w lewo i znów w dół, do środka pierwszego pola.
    const mid = p.y + h + rowGap / 2;
    line(p.x + w / 2, p.y + h, p.x + w / 2, mid);
    line(p.x + w / 2, mid, next.x + w / 2, mid);
    line(next.x + w / 2, mid, next.x + w / 2, next.y - 0.06, true);
  });
}

function comparison(b: Extract<SlideBody, { layout: "porownanie" }>, x: Ctx) {
  const { a, c, k, out } = x;
  const pad = 0.14;
  const w = a.w / 2 - 2 * pad;
  const head = fitAll([b.left, b.right], w, 0.9, Math.round(28 * k), 700);
  const headH = head.h + 2 * pad;
  const left = a.h - headH - 0.1;
  // Największe litery, przy których wszystkie wiersze (każdy tak wysoki jak jego dłuższy tekst) mieszczą się pod nagłówkiem.
  let size = Math.round(26 * k);
  const heights = (s: number) => b.rows.map((r) => fitAll(r, w, 9, s, 400, s).h + 2 * pad);
  const sum = (hs: number[]) => hs.reduce((p, q) => p + q, 0);
  while (size > MIN_SIZE && sum(heights(size)) > left) size -= 1;
  const tight = heights(size);
  // Wolne miejsce rozchodzi się po wierszach, ale z umiarem, żeby krótka tabela nie rozjechała się na cały slajd.
  const air = Math.min(0.28, Math.max(0, left - sum(tight)) / b.rows.length);
  const rows = tight.map((h) => h + air);
  x.overflow ||= head.cut || sum(tight) > left + 0.01;
  const cell = (text: string): ShapeText => ({ text, size, color: c.ink, align: "left", valign: "middle", pad });
  out.push({
    type: "table",
    x: a.x,
    y: a.y + 0.1,
    w: a.w,
    border: c.grid,
    rows: [
      {
        h: headH,
        fill: c.accent,
        cells: [b.left, b.right].map((t) => ({ text: t, size: head.size, color: c.onAccent, bold: true, align: "left", valign: "middle", pad })),
      },
      ...b.rows.map((r, i) => ({ h: rows[i], fill: c.surface, cells: r.map(cell) })),
    ],
  });
}

function quote(b: Extract<SlideBody, { layout: "cytat" }>, x: Ctx) {
  const { a, c, k, out } = x;
  const pad = 0.22;
  const ask = b.question ? fitAll([b.question], a.w - 2 * pad, 1.1, Math.round(24 * k), 700) : null;
  const askH = ask ? ask.h + 2 * pad : 0;
  const src = b.source ? fitAll([b.source], a.w - 0.4, 0.75, Math.round(20 * k)) : null;
  const srcH = src ? src.h + 0.15 : 0;
  const room = a.h - (askH ? askH + 0.35 : 0) - srcH;
  const text = quoted(b.quote);
  const q = fitAll([text], a.w - 0.4, room, Math.round(34 * k));
  x.overflow ||= q.cut || !!ask?.cut || !!src?.cut;
  const top = a.y + Math.max(0, (room - q.h) * 0.4);
  out.push({ type: "box", x: a.x, y: top, w: a.w - 0.4, h: q.h, text: { text, size: q.size, color: c.ink, italic: true, valign: "top" } });
  if (src) {
    out.push({ type: "box", x: a.x, y: top + q.h + 0.15, w: a.w - 0.4, h: src.h, text: { text: b.source, size: src.size, color: c.muted, valign: "top" } });
  }
  if (ask) {
    out.push({
      type: "box",
      x: a.x,
      y: a.y + a.h - askH,
      w: a.w,
      h: askH,
      radius: 0.1,
      fill: c.accentSoft,
      text: { text: b.question, size: ask.size, color: c.ink, bold: true, valign: "middle", pad },
    });
  }
}

function question(b: Extract<SlideBody, { layout: "pytanie" }>, x: Ctx) {
  const { a, c, k, out } = x;
  const n = b.options.length;
  if (!n) {
    // Pytanie otwarte: jedno duże zdanie, do rozmowy.
    const f = fitAll([b.question], a.w - 1, a.h - 1, Math.round(36 * k), 700);
    x.overflow ||= f.cut;
    const h = Math.min(a.h, Math.max(f.h + 1, 2.4));
    const text: ShapeText = { text: b.question, size: f.size, color: c.ink, bold: true, align: "center", valign: "middle", pad: 0.4 };
    out.push({ type: "box", x: a.x, y: a.y + (a.h - h) * 0.4, w: a.w, h, radius: 0.15, fill: c.accentSoft, text });
    return;
  }
  const q = fitAll([b.question], a.w, 1.5, Math.round(30 * k), 700);
  const cols = n === 4 ? 2 : 1;
  const rows = Math.ceil(n / cols);
  const gap = 0.25;
  const w = (a.w - (cols - 1) * gap) / cols;
  const top = a.y + q.h + 0.35;
  const maxH = (a.y + a.h - top - (rows - 1) * gap) / rows;
  const textW = w - 1.15;
  const f = fitAll(b.options, textW, maxH - 0.3, Math.round(26 * k));
  x.overflow ||= q.cut || f.cut;
  const h = Math.min(maxH, Math.max(f.h + 0.4, 1.15));
  out.push({ type: "box", x: a.x, y: a.y, w: a.w, h: q.h, text: { text: b.question, size: q.size, color: c.ink, bold: true, valign: "top" } });
  b.options.forEach((o, i) => {
    const bx = a.x + (i % cols) * (w + gap);
    const by = top + Math.floor(i / cols) * (h + gap);
    out.push(
      { type: "box", x: bx, y: by, w, h, radius: 0.12, fill: c.surface, stroke: c.accent, lw: 1.5 },
      {
        type: "box", x: bx + 0.2, y: by + h / 2 - 0.29, w: 0.58, h: 0.58, ellipse: true, fill: c.accent,
        text: { text: ANSWER_LETTERS[i], size: 20, color: c.onAccent, bold: true, align: "center", valign: "middle" },
      },
      { type: "box", x: bx + 0.98, y: by, w: textW, h, text: { text: o, size: f.size, color: c.ink, valign: "middle" } },
    );
  });
}

export interface SlideDrawing {
  shapes: SlideShape[];
  /** Tekstu jest za dużo: nie mieści się nawet najmniejszymi czytelnymi literami. */
  overflow: boolean;
}

/** Kształty slajdu z układem. null: zwykłe punkty (jedno pole tekstowe, rysowane osobno). */
export function slideShapes(d: Pick<SlideDraft, "bullets" | "layout">, theme: Theme): SlideDrawing | null {
  const b = readSlide(d);
  const x: Ctx = { a: bodyArea(theme), c: theme.colors, k: wide(theme) ? 0.9 : 1, out: [], overflow: false };
  switch (b.layout) {
    case "os-czasu":
      timeline(b, x);
      break;
    case "schemat":
      chain(b, x);
      break;
    case "porownanie":
      comparison(b, x);
      break;
    case "cytat":
      quote(b, x);
      break;
    case "pytanie":
      question(b, x);
      break;
    default:
      return null;
  }
  return { shapes: x.out, overflow: x.overflow };
}
