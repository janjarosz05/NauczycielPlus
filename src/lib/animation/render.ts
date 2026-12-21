/**
 * Silnik animacji. Czysta funkcja: (scena, chwila t) -> lista prostych kształtów do narysowania.
 *
 * Silnik niczego nie rysuje sam i nie zna przeglądarki: kształty maluje paint.ts na płótnie
 * (canvas). Dzięki temu ten sam kod daje podgląd w edytorze, plik wideo i testy bez przeglądarki.
 */
import { angleText, degStep, piStep, xAxisMode } from "./angles";
import { parseExpr, prettyFormula } from "./expr";
import { DEFAULT_THEME, type ThemeColors } from "../themes";
import { LETTERS, totalDuration, type SceneContent, type SceneSpec } from "./scene";

export const W = 1280;
export const H = 720;

/** Kolory, którymi silnik rysuje scenę. Bez podania: motyw domyślny. */
export type Palette = ThemeColors;
export const DEFAULT_PALETTE: Palette = DEFAULT_THEME.colors;

export type Weight = 400 | 500 | 600 | 700;

export type Op =
  | { op: "rect"; x: number; y: number; w: number; h: number; r?: number; fill?: string; stroke?: string; lw?: number; alpha?: number }
  | {
      op: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      color: string;
      weight?: Weight;
      italic?: boolean;
      align?: "left" | "center" | "right";
      baseline?: "top" | "middle";
      alpha?: number;
      /** Który element treści to jest (np. „option:2”). Strażnik opisuje nim problemy z miejscem. */
      ref?: string;
      /** Tekst się nie zmieścił i jego koniec zastąpiło „…”. */
      cut?: boolean;
      /** Obwódka liter w tym kolorze (zwykle kolor tła): podpis zostaje czytelny, gdy przechodzi przez niego wykres. */
      halo?: string;
    }
  | {
      op: "line";
      pts: [number, number][];
      color: string;
      lw: number;
      alpha?: number;
      dash?: number[];
      /** Grot strzałki na końcu linii. */
      head?: boolean;
      clip?: { x: number; y: number; w: number; h: number };
    }
  | { op: "circle"; x: number; y: number; r: number; fill?: string; stroke?: string; lw?: number; alpha?: number }
  | { op: "arc"; x: number; y: number; r: number; from: number; to: number; color: string; lw: number; alpha?: number };

/** Szerokość tekstu w pikselach. W przeglądarce liczy ją canvas, w testach wystarcza przybliżenie. */
export type Measure = (text: string, size: number, weight?: Weight) => number;

export const approxMeasure: Measure = (text, size, weight = 400) => text.length * size * (weight >= 600 ? 0.56 : 0.52);
/** Ostrożna miara, szersza od zwykłych czcionek. Strażnik sprawdza nią, czy tekst zmieści się na każdym komputerze. */
export const safeMeasure: Measure = (text, size, weight) => approxMeasure(text, size, weight) * 1.1;

// ---------- Tempo ----------

/** Ile sekund cała treść sceny zostaje na ekranie przed końcem (razem z wygaszaniem). */
export const HOLD = 1.5;
/** Najkrótszy odstęp między kolejnymi elementami listy, żeby nie wskakiwały naraz. */
const MIN_ITEM_GAP = 0.4;
const GRAPH = { drawStart: 1, minDraw: 1.5, pointsPause: 0.3, pointIn: 0.45, minPointGap: 0.35 };
const QUIZ = { firstOption: 0.8, optionGap: 0.35, optionIn: 0.45, pause: 0.6, think: 2, revealIn: 0.5 };
const roundUpHalf = (v: number) => Math.ceil(v * 2 - 1e-9) / 2;

/**
 * Najkrótszy czas sceny, przy którym cała treść zdąży się pojawić i zostać na ekranie przez HOLD sekund.
 * Liczony z tych samych stałych, których używa animacja, więc parser i silnik się nie rozjadą.
 */
export function minDuration(s: SceneContent): number {
  const list = (start: number, n: number, tail: number) => start + tail + 0.5 + MIN_ITEM_GAP * Math.max(0, n - 1);
  switch (s.kind) {
    case "plansza":
      return roundUpHalf((s.subtitle ? 1.4 : 1.1) + HOLD);
    case "punkty":
    case "schemat":
      return roundUpHalf(list(0.8, s.items.length, HOLD));
    case "os-czasu":
      return roundUpHalf(list(1.2, s.events.length, HOLD));
    case "kroki":
      return roundUpHalf(list(0.8, s.steps.length, 2));
    case "wykres": {
      const n = s.points.length;
      const points = n ? GRAPH.pointsPause + GRAPH.pointIn + (n - 1) * GRAPH.minPointGap : 0;
      return roundUpHalf(GRAPH.drawStart + GRAPH.minDraw + points + HOLD);
    }
    case "pytanie": {
      const thinkFrom = QUIZ.firstOption + (s.options.length - 1) * QUIZ.optionGap + QUIZ.pause;
      return roundUpHalf(thinkFrom + QUIZ.think + QUIZ.revealIn + HOLD);
    }
  }
}

// ---------- Czas i ruch ----------

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Płynne wyhamowanie ruchu (ease-out). */
export const ease = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
export const easeInOut = (v: number) => {
  const p = clamp01(v);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};
/** Postęp pojawiania się elementu: 0 przed czasem `at`, 1 po `at + len`. */
export const appear = (t: number, at: number, len = 0.5) => ease((t - at) / len);

/** Kiedy pojawiają się kolejne elementy listy: równo, ale tak, żeby na końcu był czas na przeczytanie. */
export function stagger(n: number, start: number, duration: number, tail = 1.5): number[] {
  const end = Math.max(start, duration - tail - 0.5);
  const step = n > 1 ? Math.min(2.2, (end - start) / (n - 1)) : 0;
  return Array.from({ length: n }, (_, i) => start + i * step);
}

// ---------- Tekst ----------

/** Łamie tekst na linie mieszczące się w szerokości `max`. */
export function wrap(text: string, max: number, size: number, weight: Weight, m: Measure): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (m(candidate, size, weight) <= max) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    // Słowo dłuższe niż cała linia: tniemy je na kawałki.
    let rest = word;
    while (m(rest, size, weight) > max && rest.length > 1) {
      let k = rest.length - 1;
      while (k > 1 && m(rest.slice(0, k), size, weight) > max) k--;
      lines.push(rest.slice(0, k));
      rest = rest.slice(k);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

/**
 * Dobiera rozmiar liter tak, żeby tekst zmieścił się w `maxLines` liniach. W ostateczności skraca go „…”
 * i zaznacza to w `cut`, żeby strażnik mógł o tym powiedzieć (nic nie znika po cichu).
 */
export function fit(
  text: string,
  max: number,
  size: number,
  minSize: number,
  maxLines: number,
  weight: Weight,
  m: Measure,
): { lines: string[]; size: number; cut: boolean } {
  let s = size;
  let lines = wrap(text, max, s, weight, m);
  while (lines.length > maxLines && s > minSize) {
    s = Math.max(minSize, s - 2);
    lines = wrap(text, max, s, weight, m);
  }
  if (lines.length <= maxLines) return { lines, size: s, cut: false };
  lines = lines.slice(0, maxLines);
  let last = lines[maxLines - 1];
  while (last.length > 1 && m(`${last}…`, s, weight) > max) last = last.slice(0, -1);
  lines[maxLines - 1] = `${last.trimEnd()}…`;
  return { lines, size: s, cut: true };
}

/** Czy jakieś słowo jest szersze niż linia, więc zostałoby przełamane w połowie („kościuszko|wskie”). */
const breaksWord = (texts: string[], max: number, size: number, weight: Weight, m: Measure) =>
  texts.some((t) => t.split(/\s+/).some((word) => m(word, size, weight) > max));

/** Liczba na osi: polski przecinek i prawdziwy minus. */
export function formatNumber(n: number): string {
  const r = Math.round(n * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r)
    .replace(".", ",")
    .replace("-", "−");
}

// ---------- Rysowanie scen ----------

interface Ctx {
  t: number;
  d: number;
  m: Measure;
  ops: Op[];
  /** Dolna granica treści (nad napisem). */
  bottom: number;
  /** Kolory motywu. */
  th: Palette;
}

const LEFT = 80;
const RIGHT = W - 80;

function textOp(c: Ctx, o: Omit<Extract<Op, { op: "text" }>, "op">) {
  c.ops.push({ op: "text", ...o });
}

/** Oznaczenie linii tekstu dla strażnika: który to element i czy ta linia kończy się ucięciem. */
function tag(ref: string, f?: { lines: string[]; cut: boolean }, line = 0): { ref: string; cut?: boolean } {
  return f?.cut && line === f.lines.length - 1 ? { ref, cut: true } : { ref };
}

/** Nagłówek sceny z akcentem pod spodem. Zwraca, od jakiej wysokości zaczyna się treść. */
function header(c: Ctx, title: string | undefined): number {
  if (!title) return 72;
  const p = appear(c.t, 0, 0.6);
  const f = fit(title, RIGHT - LEFT, 46, 30, 2, 700, c.m);
  const { lines, size } = f;
  const lh = size * 1.2;
  lines.forEach((ln, i) =>
    textOp(c, { x: LEFT, y: 52 + i * lh + (1 - p) * 14, text: ln, size, weight: 700, color: c.th.ink, alpha: p, ...tag("title", f, i) }),
  );
  const y = 52 + lines.length * lh + 12;
  c.ops.push({ op: "rect", x: LEFT, y, w: 120 * appear(c.t, 0.2, 0.7), h: 6, r: 3, fill: c.th.highlight });
  return y + 44;
}

/** Napis na dole ekranu. Liczony najpierw (żeby treść go omijała), rysowany na końcu (na wierzchu). */
function caption(out: Op[], text: string | undefined, t: number, m: Measure, th: Palette = DEFAULT_PALETTE): number {
  if (!text) return H - 56;
  const f = fit(text, W - 260, 28, 20, 2, 500, m);
  const { lines, size } = f;
  const lh = size * 1.3;
  const width = Math.max(...lines.map((l) => m(l, size, 500))) + 64;
  const h = lines.length * lh + 30;
  const y = H - h - 28;
  const p = appear(t, 0.3, 0.5);
  out.push({ op: "rect", x: (W - width) / 2, y, w: width, h, r: 14, fill: th.caption, alpha: 0.9 * p });
  lines.forEach((ln, i) =>
    out.push({
      op: "text",
      x: W / 2,
      y: y + 15 + i * lh,
      text: ln,
      size,
      weight: 500,
      color: th.captionInk,
      align: "center",
      alpha: p,
      ...tag("caption", f, i),
    }),
  );
  return y - 24;
}

function plansza(s: Extract<SceneSpec, { kind: "plansza" }>, c: Ctx) {
  c.ops.push({ op: "rect", x: 0, y: 0, w: W, h: H, fill: c.th.cover });
  const title = fit(s.title || " ", W - 240, 72, 40, 3, 700, c.m);
  const lh = title.size * 1.15;
  const sub = s.subtitle ? fit(s.subtitle, W - 320, 32, 22, 2, 400, c.m) : null;
  const subH = sub ? sub.lines.length * sub.size * 1.35 + 40 : 0;
  const blockH = title.lines.length * lh + 36 + subH;
  const top = Math.max(60, (c.bottom + 56 - blockH) / 2);
  const p = appear(c.t, 0.1, 0.8);
  title.lines.forEach((ln, i) =>
    textOp(c, {
      x: W / 2,
      y: top + i * lh + (1 - p) * 26,
      text: ln,
      size: title.size,
      weight: 700,
      color: c.th.onCover,
      align: "center",
      alpha: p,
      ...tag("title", title, i),
    }),
  );
  const lineY = top + title.lines.length * lh + 16;
  const lw = 160 * appear(c.t, 0.5, 0.6);
  c.ops.push({ op: "rect", x: W / 2 - lw / 2, y: lineY, w: lw, h: 5, r: 2.5, fill: c.th.highlight });
  if (sub) {
    const q = appear(c.t, 0.8, 0.6);
    sub.lines.forEach((ln, i) =>
      textOp(c, {
        x: W / 2,
        y: lineY + 36 + i * sub.size * 1.35,
        text: ln,
        size: sub.size,
        color: c.th.onCoverSoft,
        align: "center",
        alpha: q,
        ...tag("subtitle", sub, i),
      }),
    );
  }
}

function punkty(s: Extract<SceneSpec, { kind: "punkty" }>, c: Ctx) {
  const top = header(c, s.title);
  const textX = LEFT + 50;
  const maxW = RIGHT - textX;
  let size = 40;
  let blocks = s.items.map((it) => wrap(it, maxW, size, 400, c.m));
  const height = (sz: number, bl: string[][]) => bl.reduce((sum, l) => sum + l.length * sz * 1.25, 0) + (bl.length - 1) * sz * 0.8;
  while (height(size, blocks) > c.bottom - top && size > 20) {
    size -= 2;
    blocks = s.items.map((it) => wrap(it, maxW, size, 400, c.m));
  }
  const times = stagger(s.items.length, 0.8, c.d);
  let y = top;
  blocks.forEach((lines, i) => {
    const p = appear(c.t, times[i], 0.5);
    c.ops.push({ op: "circle", x: LEFT + 14, y: y + size * 0.6, r: 10 * (0.4 + 0.6 * p), fill: c.th.accent, alpha: p });
    lines.forEach((ln, j) =>
      textOp(c, { x: textX + (1 - p) * 24, y: y + j * size * 1.25, text: ln, size, color: c.th.ink, alpha: p, ref: `item:${i}` }),
    );
    y += lines.length * size * 1.25 + size * 0.8;
  });
}

function kroki(s: Extract<SceneSpec, { kind: "kroki" }>, c: Ctx) {
  const top = header(c, s.title);
  const hasNotes = s.steps.some((st) => st.note);
  const textX = LEFT + 56;
  const noteW = hasNotes ? 380 : 0;
  const textW = RIGHT - textX - noteW - (hasNotes ? 24 : 0);
  const noteX = RIGHT - noteW;
  let size = 40;
  const layout = (sz: number) =>
    s.steps.map((st) => ({
      lines: wrap(st.text, textW, sz, 600, c.m),
      note: st.note ? fit(st.note, noteW, Math.round(sz * 0.65), 16, 2, 400, c.m) : null,
    }));
  const rowH = (r: ReturnType<typeof layout>[number], sz: number) =>
    Math.max(r.lines.length * sz * 1.2, r.note ? r.note.lines.length * r.note.size * 1.25 : 0) + 26;
  let rows = layout(size);
  while (rows.reduce((sum, r) => sum + rowH(r, size) + 10, 0) > c.bottom - top + 10 && size > 22) {
    size -= 2;
    rows = layout(size);
  }
  const times = stagger(s.steps.length, 0.8, c.d, 2);
  const active = times.reduce((a, at, i) => (c.t >= at ? i : a), -1);
  const last = s.steps.length - 1;
  let y = top - 8;
  rows.forEach((r, i) => {
    const p = appear(c.t, times[i], 0.5);
    const h = rowH(r, size);
    if (i === active) {
      c.ops.push({ op: "rect", x: LEFT - 16, y, w: RIGHT - LEFT + 32, h, r: 12, fill: c.th.accentSoft, alpha: p });
    }
    if (i === last) {
      const q = appear(c.t, times[last] + 0.9, 0.4);
      c.ops.push({ op: "rect", x: LEFT - 16, y, w: RIGHT - LEFT + 32, h, r: 12, stroke: c.th.highlight, lw: 4, alpha: q });
    }
    const cy = y + h / 2;
    c.ops.push({ op: "circle", x: LEFT + 16, y: cy, r: 17, fill: c.th.accent, alpha: p });
    textOp(c, { x: LEFT + 16, y: cy, text: String(i + 1), size: 18, weight: 700, color: c.th.onAccent, align: "center", baseline: "middle", alpha: p });
    const textTop = cy - (r.lines.length * size * 1.2) / 2 + size * 0.08;
    r.lines.forEach((ln, j) =>
      textOp(c, {
        x: textX,
        y: textTop + j * size * 1.2 + (1 - p) * 10,
        text: ln,
        size,
        weight: 600,
        color: c.th.ink,
        alpha: p * (active > i ? 0.78 : 1),
        ref: `step:${i}`,
      }),
    );
    if (r.note) {
      const nt = r.note;
      const q = appear(c.t, times[i] + 0.3, 0.5);
      const noteTop = cy - (nt.lines.length * nt.size * 1.25) / 2;
      nt.lines.forEach((ln, j) =>
        textOp(c, { x: noteX, y: noteTop + j * nt.size * 1.25, text: ln, size: nt.size, italic: true, color: c.th.muted, alpha: q, ...tag(`note:${i}`, nt, j) }),
      );
    }
    y += h + 10;
  });
}

/** „Ładny” krok podziałki osi: 1, 2 albo 5 razy potęga dziesięciu. */
export function niceStep(span: number, target: number): number {
  const raw = span / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  return (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
}

function ticks(lo: number, hi: number, step: number): number[] {
  const out: number[] = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}

/** Zakres osi y dobrany do wartości funkcji (bez skrajnych wartości przy asymptotach). */
export function autoRange(fn: (x: number) => number, x: [number, number]): [number, number] {
  const vals: number[] = [];
  for (let i = 0; i <= 200; i++) {
    const v = fn(x[0] + ((x[1] - x[0]) * i) / 200);
    if (Number.isFinite(v)) vals.push(v);
  }
  if (!vals.length) return [-5, 5];
  vals.sort((a, b) => a - b);
  let lo = vals[Math.floor(vals.length * 0.04)];
  let hi = vals[Math.ceil(vals.length * 0.96) - 1];
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  if (lo > 0 && lo < span * 0.6) lo = 0;
  if (hi < 0 && -hi < span * 0.6) hi = 0;
  const pad = (hi - lo) * 0.12;
  return [lo - pad, hi + pad];
}

function wykres(s: Extract<SceneSpec, { kind: "wykres" }>, c: Ctx) {
  const top = header(c, s.title || `y = ${prettyFormula(s.fn)}`);
  const parsed = parseExpr(s.fn);
  const fn = parsed.ok ? parsed.fn : () => NaN;
  const [x0, x1] = s.x;
  const [y0, y1] = s.y ?? autoRange(fn, s.x);
  const box = { x: LEFT + 50, y: top - 6, w: RIGHT - LEFT - 70, h: c.bottom - top - 30 };
  const sx = (x: number) => box.x + ((x - x0) / (x1 - x0)) * box.w;
  const sy = (y: number) => box.y + box.h - ((y - y0) / (y1 - y0)) * box.h;

  const g = appear(c.t, 0, 0.6);
  // Oś x jak w szkole: przy sinusie podziałka π/2, π, 3π/2…, przy wzorze z x° stopnie 90°, 180°…
  const mode = xAxisMode(s.fn);
  const spanX = x1 - x0;
  const xStep = mode === "pi" ? piStep(spanX) : mode === "deg" ? (degStep(spanX) ?? niceStep(spanX, 6)) : niceStep(spanX, 10);
  const xText = (v: number) => angleText(v, mode, formatNumber);
  const xs = ticks(x0, x1, xStep);
  const ys = ticks(y0, y1, niceStep(y1 - y0, 6));
  for (const v of xs) c.ops.push({ op: "line", pts: [[sx(v), box.y], [sx(v), box.y + box.h]], color: c.th.grid, lw: 1.5, alpha: g });
  for (const v of ys) c.ops.push({ op: "line", pts: [[box.x, sy(v)], [box.x + box.w, sy(v)]], color: c.th.grid, lw: 1.5, alpha: g });

  // Osie przez zero, a jeśli zera nie ma w zakresie: przy brzegu wykresu.
  const axisY = y0 <= 0 && y1 >= 0 ? sy(0) : y0 > 0 ? box.y + box.h : box.y;
  const axisX = x0 <= 0 && x1 >= 0 ? sx(0) : x0 > 0 ? box.x : box.x + box.w;
  const a = appear(c.t, 0.2, 0.8);
  c.ops.push({ op: "line", pts: [[box.x - 10, axisY], [box.x - 10 + (box.w + 34) * a, axisY]], color: c.th.ink, lw: 3, head: a > 0.98, alpha: g });
  c.ops.push({ op: "line", pts: [[axisX, box.y + box.h + 10], [axisX, box.y + box.h + 10 - (box.h + 34) * a]], color: c.th.ink, lw: 3, head: a > 0.98, alpha: g });
  // Nazwy osi stoją tam, gdzie nie ma podpisów podziałki: „x” nad osią (podpisy są pod nią, a ostatni,
  // np. „360°”, sięga końca strzałki), „y” na prawo od strzałki (podpisy są na lewo od osi).
  textOp(c, { x: box.x + box.w + 18, y: axisY - 38, text: "x", size: 24, italic: true, weight: 600, color: c.th.ink, alpha: a });
  textOp(c, { x: axisX + 12, y: box.y - 30, text: "y", size: 24, italic: true, weight: 600, color: c.th.ink, alpha: a });

  // Podpisy podziałki rysujemy dopiero na wykresie, z obwódką w kolorze tła. Sinus przecina oś dokładnie
  // przy π, 2π…, więc bez tego krzywa przechodziłaby przez środek podpisów.
  const tickLabels = () => {
    const tickAlpha = appear(c.t, 0.6, 0.6);
    const halo = c.th.bg;
    const labelBelow = axisY + 30 < box.y + box.h + 34;
    for (const v of xs) {
      if (Math.abs(v) < 1e-9 && axisX === sx(0)) continue;
      textOp(c, { x: sx(v), y: labelBelow ? axisY + 10 : axisY - 30, text: xText(v), size: 20, color: c.th.muted, align: "center", alpha: tickAlpha, halo });
    }
    for (const v of ys) {
      if (Math.abs(v) < 1e-9) continue;
      textOp(c, { x: axisX - 10, y: sy(v), text: formatNumber(v), size: 20, color: c.th.muted, align: "right", baseline: "middle", alpha: tickAlpha, halo });
    }
    if (x0 <= 0 && x1 >= 0 && y0 <= 0 && y1 >= 0) {
      textOp(c, { x: sx(0) - 10, y: sy(0) + 10, text: "0", size: 20, color: c.th.muted, align: "right", alpha: tickAlpha, halo });
    }
  };

  // Wykres rysuje się od lewej do prawej. W krótszej scenie rysuje się szybciej, żeby zdążyły wszystkie punkty.
  const n = s.points.length;
  const drawStart = GRAPH.drawStart;
  const pointsTail = n ? GRAPH.pointsPause + GRAPH.pointIn + (n - 1) * GRAPH.minPointGap : 0;
  const drawLen = Math.max(GRAPH.minDraw, Math.min(c.d * 0.4, c.d - HOLD - drawStart - pointsTail));
  const prog = easeInOut((c.t - drawStart) / drawLen);
  const N = 400;
  const upto = Math.floor(N * prog);
  const spanY = y1 - y0;
  let seg: [number, number][] = [];
  const flush = () => {
    if (seg.length > 1) c.ops.push({ op: "line", pts: seg, color: c.th.accent, lw: 5, clip: box });
    seg = [];
  };
  let prev = NaN;
  for (let i = 0; i <= upto; i++) {
    const x = x0 + ((x1 - x0) * i) / N;
    const v = fn(x);
    if (!Number.isFinite(v) || (Number.isFinite(prev) && Math.abs(v - prev) > spanY * 1.5)) {
      flush();
      prev = v;
      if (!Number.isFinite(v)) continue;
    }
    const vy = Math.min(y1 + spanY * 2, Math.max(y0 - spanY * 2, v));
    seg.push([sx(x), sy(vy)]);
    prev = v;
  }
  flush();
  tickLabels();

  // Punkty pojawiają się po narysowaniu wykresu. Opisy układamy z góry, żeby na siebie nie wchodziły.
  const pointsAt = drawStart + drawLen + GRAPH.pointsPause;
  const pointGap = n > 1 ? Math.min(0.7, Math.max(GRAPH.minPointGap, (c.d - HOLD - GRAPH.pointIn - pointsAt) / (n - 1))) : 0;
  const labels = placeLabels(
    s.points.map((pt) => ({
      x: sx(pt.x),
      y: sy(pt.y),
      w: c.m(`(${xText(pt.x)}; ${formatNumber(pt.y)})${pt.label ? ` ${pt.label}` : ""}`, 22, 600) + 20,
    })),
    box,
  );
  s.points.forEach((pt, i) => {
    const p = appear(c.t, pointsAt + i * pointGap, GRAPH.pointIn);
    if (p <= 0) return;
    const px = sx(pt.x);
    const py = sy(pt.y);
    c.ops.push({ op: "line", pts: [[px, py], [px, axisY]], color: c.th.muted, lw: 2, dash: [6, 6], alpha: p * 0.8 });
    c.ops.push({ op: "line", pts: [[px, py], [axisX, py]], color: c.th.muted, lw: 2, dash: [6, 6], alpha: p * 0.8 });
    c.ops.push({ op: "circle", x: px, y: py, r: 10 * p, fill: c.th.highlight, stroke: c.th.surface, lw: 3 });
    const label = `(${xText(pt.x)}; ${formatNumber(pt.y)})${pt.label ? ` ${pt.label}` : ""}`;
    const { x: lx, y: ly, w: lw } = labels[i];
    c.ops.push({ op: "rect", x: lx, y: ly, w: lw, h: LABEL_H, r: 8, fill: c.th.surface, stroke: c.th.grid, lw: 1.5, alpha: p });
    textOp(c, { x: lx + 10, y: ly + LABEL_H / 2, text: label, size: 22, weight: 600, color: c.th.ink, baseline: "middle", alpha: p, ref: `point:${i}` });
  });
}

const LABEL_H = 34;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: Box, b: Box, margin = 6) =>
  a.x < b.x + b.w + margin && b.x < a.x + a.w + margin && a.y < b.y + b.h + margin && b.y < a.y + a.h + margin;

/** Dla każdego punktu wybiera miejsce na opis: obok punktu, w kadrze i nie na innym opisie ani punkcie. */
export function placeLabels(points: { x: number; y: number; w: number }[], area: Box): Box[] {
  const placed: Box[] = [];
  const dots: Box[] = points.map((p) => ({ x: p.x - 12, y: p.y - 12, w: 24, h: 24 }));
  for (const p of points) {
    const candidates: Box[] = [
      { x: p.x + 16, y: p.y - 46, w: p.w, h: LABEL_H },
      { x: p.x - 16 - p.w, y: p.y - 46, w: p.w, h: LABEL_H },
      { x: p.x + 16, y: p.y + 14, w: p.w, h: LABEL_H },
      { x: p.x - 16 - p.w, y: p.y + 14, w: p.w, h: LABEL_H },
      { x: p.x - p.w / 2, y: p.y - 58, w: p.w, h: LABEL_H },
      { x: p.x - p.w / 2, y: p.y + 24, w: p.w, h: LABEL_H },
    ];
    const inside = (b: Box) => b.x >= area.x && b.x + b.w <= area.x + area.w && b.y >= area.y && b.y + b.h <= area.y + area.h;
    const free = (b: Box) => !placed.some((o) => overlaps(b, o)) && !dots.some((d) => overlaps(b, d, 2));
    const best = candidates.find((b) => inside(b) && free(b)) ?? candidates.find(inside) ?? candidates[0];
    placed.push(best);
  }
  return placed;
}

/** Punkt w połowie drogi wzdłuż łamanej: do rysowania strzałki „w trakcie”. */
function partial(pts: [number, number][], q: number): [number, number][] {
  if (q >= 1) return pts;
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = lens.reduce((a, b) => a + b, 0) * clamp01(q);
  const out: [number, number][] = [pts[0]];
  for (let i = 0; i < lens.length; i++) {
    if (left >= lens[i]) {
      out.push(pts[i + 1]);
      left -= lens[i];
      continue;
    }
    const k = lens[i] ? left / lens[i] : 0;
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]);
    break;
  }
  return out;
}

function schemat(s: Extract<SceneSpec, { kind: "schemat" }>, c: Ctx) {
  const top = header(c, s.title);
  const n = s.items.length;
  const gap = 84;
  const rowGap = 70;
  // Etapy w jednym rzędzie (do 4) albo w dwóch, a przy długich tekstach po 2 w rzędzie.
  // Wygrywa układ z największymi literami, w którym żaden tekst nie jest ucięty i wszystko mieści się w kadrze.
  const layout = (perRow: number, size: number) => {
    const rows = Math.ceil(n / perRow);
    const boxW = (RIGHT - LEFT - (perRow - 1) * gap) / perRow;
    const fitted = s.items.map((it) => fit(it, boxW - 36, size, size, 4, 600, c.m));
    const boxH = Math.max(...fitted.map((f) => f.lines.length)) * size * 1.25 + 44;
    const ok = !fitted.some((f) => f.cut) && rows * boxH + (rows - 1) * rowGap <= c.bottom - top;
    const broken = breaksWord(s.items, boxW - 36, size, 600, c.m);
    return { perRow, rows, boxW, boxH, size, fitted, ok, broken };
  };
  const candidates = [...new Set([n <= 4 ? n : Math.ceil(n / 2), Math.min(2, n)])];
  let best: ReturnType<typeof layout> | undefined;
  // Najpierw szukamy układu, w którym żadne słowo nie jest przełamane w połowie. Gdy takiego nie ma, bierzemy zwykły.
  for (const whole of [true, false]) {
    for (const perRow of best ? [] : candidates) {
      for (let size = 30; size >= 20; size -= 2) {
        const l = layout(perRow, size);
        if (!l.ok || (whole && l.broken)) continue;
        if (!best || l.size > best.size) best = l;
        break;
      }
    }
  }
  const { perRow, rows, boxW, boxH, size, fitted } = best ?? layout(candidates[candidates.length - 1], 20);
  const totalH = rows * boxH + (rows - 1) * rowGap;
  const y0 = top + Math.max(0, (c.bottom - top - totalH) / 2);
  const pos = s.items.map((_, i) => {
    const r = Math.floor(i / perRow);
    const inRow = Math.min(perRow, n - r * perRow);
    const offset = ((perRow - inRow) * (boxW + gap)) / 2;
    return { x: LEFT + offset + (i % perRow) * (boxW + gap), y: y0 + r * (boxH + rowGap), r };
  });
  const times = stagger(n, 0.8, c.d);
  pos.forEach((b, i) => {
    if (i > 0) {
      const a = pos[i - 1];
      const pts: [number, number][] =
        a.r === b.r
          ? [
              [a.x + boxW + 10, a.y + boxH / 2],
              [b.x - 10, b.y + boxH / 2],
            ]
          : [
              [a.x + boxW / 2, a.y + boxH + 8],
              [a.x + boxW / 2, a.y + boxH + rowGap / 2],
              [b.x + boxW / 2, a.y + boxH + rowGap / 2],
              [b.x + boxW / 2, b.y - 8],
            ];
      const q = clamp01((c.t - (times[i] - 0.5)) / 0.45);
      if (q > 0) c.ops.push({ op: "line", pts: partial(pts, q), color: c.th.accent, lw: 4, head: q >= 1 });
    }
    const p = appear(c.t, times[i], 0.5);
    const lift = (1 - p) * 16;
    c.ops.push({ op: "rect", x: b.x, y: b.y + lift, w: boxW, h: boxH, r: 16, fill: c.th.surface, stroke: c.th.accent, lw: 3, alpha: p });
    const f = fitted[i];
    const lh = size * 1.25;
    const ty = b.y + lift + boxH / 2 - (f.lines.length * lh) / 2 + size * 0.1;
    f.lines.forEach((ln, j) =>
      textOp(c, { x: b.x + boxW / 2, y: ty + j * lh, text: ln, size, weight: 600, color: c.th.ink, align: "center", alpha: p, ...tag(`item:${i}`, f, j) }),
    );
  });
}

function osCzasu(s: Extract<SceneSpec, { kind: "os-czasu" }>, c: Ctx) {
  const top = header(c, s.title);
  const n = s.events.length;
  const x0 = LEFT + 20;
  const x1 = RIGHT - 20;
  const slot = (x1 - x0) / n;
  // Daty nad osią: wspólna wielkość liter, najwyżej 2 linie.
  const datesAt = (sz: number) => s.events.map((e) => fit(e.date, slot - 16, sz, sz, 2, 700, c.m));
  let dateSize = 36;
  let dates = datesAt(dateSize);
  while ((dates.some((f) => f.cut) || breaksWord(s.events.map((e) => e.date), slot - 16, dateSize, 700, c.m)) && dateSize > 20) {
    dateSize -= 2;
    dates = datesAt(dateSize);
  }
  const dateLines = Math.max(...dates.map((f) => f.lines.length));
  const lineY = top + Math.max(90, 40 + dateLines * dateSize * 1.1, (c.bottom - top) * 0.36);
  // Opisy pod osią: wspólna wielkość liter i tyle linii, ile zmieści się do dołu kadru.
  const labelTop = lineY + 36;
  const labelsAt = (sz: number) => {
    const maxLines = Math.max(1, Math.floor((c.bottom - labelTop) / (sz * 1.3)));
    return s.events.map((e) => fit(e.label, slot - 20, sz, sz, maxLines, 400, c.m));
  };
  let labelSize = 28;
  let labels = labelsAt(labelSize);
  while ((labels.some((f) => f.cut) || breaksWord(s.events.map((e) => e.label), slot - 20, labelSize, 400, c.m)) && labelSize > 18) {
    labelSize -= 2;
    labels = labelsAt(labelSize);
  }

  const lp = appear(c.t, 0.3, 1);
  c.ops.push({ op: "line", pts: [[x0, lineY], [x0 + (x1 - x0) * lp, lineY]], color: c.th.accent, lw: 6, head: lp > 0.98 });
  const times = stagger(n, 1.2, c.d);
  s.events.forEach((_, i) => {
    const p = appear(c.t, times[i], 0.5);
    const cx = x0 + slot * (i + 0.5);
    c.ops.push({ op: "circle", x: cx, y: lineY, r: 14 * (0.5 + 0.5 * p), fill: c.th.highlight, stroke: c.th.surface, lw: 4, alpha: p });
    const date = dates[i];
    const dateTop = lineY - 34 - date.lines.length * dateSize * 1.1 - (1 - p) * 10;
    date.lines.forEach((ln, j) =>
      textOp(c, {
        x: cx,
        y: dateTop + j * dateSize * 1.1,
        text: ln,
        size: dateSize,
        weight: 700,
        color: c.th.accent,
        align: "center",
        alpha: p,
        ...tag(`date:${i}`, date, j),
      }),
    );
    const label = labels[i];
    label.lines.forEach((ln, j) =>
      textOp(c, {
        x: cx,
        y: labelTop + j * labelSize * 1.3 + (1 - p) * 10,
        text: ln,
        size: labelSize,
        color: c.th.ink,
        align: "center",
        alpha: p,
        ...tag(`event:${i}`, label, j),
      }),
    );
  });
}

function pytanie(s: Extract<SceneSpec, { kind: "pytanie" }>, c: Ctx) {
  const p0 = appear(c.t, 0, 0.5);
  const pill = "PYTANIE DO KLASY";
  const pillW = c.m(pill, 18, 700) + 36;
  c.ops.push({ op: "rect", x: LEFT, y: 44, w: pillW, h: 38, r: 19, fill: c.th.accent, alpha: p0 });
  textOp(c, { x: LEFT + 18, y: 63, text: pill, size: 18, weight: 700, color: c.th.onAccent, baseline: "middle", alpha: p0 });

  const q = fit(s.question || " ", RIGHT - LEFT - 40, 42, 26, 3, 700, c.m);
  const qa = appear(c.t, 0.1, 0.6);
  q.lines.forEach((ln, i) =>
    textOp(c, {
      x: LEFT,
      y: 104 + i * q.size * 1.2 + (1 - qa) * 12,
      text: ln,
      size: q.size,
      weight: 700,
      color: c.th.ink,
      alpha: qa,
      ...tag("question", q, i),
    }),
  );

  const n = s.options.length;
  const grid = n === 4;
  const cols = grid ? 2 : 1;
  const gap = 22;
  const optW = grid ? (RIGHT - LEFT - gap) / 2 : RIGHT - LEFT;
  const startY = 104 + q.lines.length * q.size * 1.2 + 34;
  const rowsCount = Math.ceil(n / cols);
  // Tekst odpowiedzi stoi między literą (z lewej) a znakiem ✓ (z prawej).
  const textW = optW - 150;
  const optionsAt = (sz: number) => s.options.map((o) => fit(o, textW, sz, sz, 3, 400, c.m));
  const heightAt = (f: { lines: string[] }[], sz: number) => Math.max(...f.map((x) => x.lines.length)) * sz * 1.25 + 40;
  let size = 34;
  let fitted = optionsAt(size);
  while ((fitted.some((f) => f.cut) || rowsCount * (heightAt(fitted, size) + gap) - gap > c.bottom - startY) && size > 22) {
    size -= 2;
    fitted = optionsAt(size);
  }
  const h = heightAt(fitted, size);

  const optsAt = (i: number) => QUIZ.firstOption + i * QUIZ.optionGap;
  const thinkFrom = optsAt(n - 1) + QUIZ.pause;
  const reveal = Math.max(thinkFrom + QUIZ.think, c.d - 2.5);
  const r = appear(c.t, reveal, QUIZ.revealIn);

  s.options.forEach((o, i) => {
    const p = appear(c.t, optsAt(i), QUIZ.optionIn);
    const x = LEFT + (i % cols) * (optW + gap);
    const y = startY + Math.floor(i / cols) * (h + gap) + (1 - p) * 14;
    const correct = i === s.answer;
    const fade = correct ? 1 : 1 - 0.55 * r;
    c.ops.push({ op: "rect", x, y, w: optW, h, r: 14, fill: c.th.surface, stroke: c.th.grid, lw: 2, alpha: p * fade });
    if (correct) c.ops.push({ op: "rect", x, y, w: optW, h, r: 14, fill: c.th.goodSoft, stroke: c.th.good, lw: 4, alpha: r });
    c.ops.push({ op: "circle", x: x + 42, y: y + h / 2, r: 24, fill: correct && r > 0.5 ? c.th.good : c.th.accent, alpha: p * fade });
    textOp(c, { x: x + 42, y: y + h / 2, text: LETTERS[i], size: 24, weight: 700, color: c.th.onAccent, align: "center", baseline: "middle", alpha: p * fade });
    const f = fitted[i];
    const ty = y + h / 2 - (f.lines.length * size * 1.25) / 2 + size * 0.1;
    f.lines.forEach((ln, j) =>
      textOp(c, { x: x + 86, y: ty + j * size * 1.25, text: ln, size, color: c.th.ink, alpha: p * fade, ...tag(`option:${i}`, f, j) }),
    );
    if (correct) {
      textOp(c, { x: x + optW - 22, y: y + h / 2, text: "✓", size: 34, weight: 700, color: c.th.good, align: "right", baseline: "middle", alpha: r, ref: "answer" });
    }
  });

  // Czas do namysłu: odliczanie w rogu.
  if (c.t >= thinkFrom && c.t < reveal + 0.5) {
    const k = appear(c.t, thinkFrom, 0.4) * (1 - appear(c.t, reveal, 0.5));
    const cx = RIGHT - 34;
    const cy = 64;
    const left = clamp01((reveal - c.t) / (reveal - thinkFrom));
    c.ops.push({ op: "circle", x: cx, y: cy, r: 30, stroke: c.th.grid, lw: 8, alpha: k });
    c.ops.push({ op: "arc", x: cx, y: cy, r: 30, from: -Math.PI / 2, to: -Math.PI / 2 + Math.PI * 2 * left, color: c.th.highlight, lw: 8, alpha: k });
    textOp(c, { x: cx, y: cy, text: String(Math.max(1, Math.ceil(reveal - c.t))), size: 24, weight: 700, color: c.th.ink, align: "center", baseline: "middle", alpha: k });
    textOp(c, { x: cx - 48, y: cy, text: "Pomyśl…", size: 22, color: c.th.muted, align: "right", baseline: "middle", alpha: k });
  }
}

/** Jedna scena w chwili t (w sekundach od początku sceny). */
export function renderScene(s: SceneSpec, t: number, m: Measure, th: Palette = DEFAULT_PALETTE): Op[] {
  const ops: Op[] = [{ op: "rect", x: 0, y: 0, w: W, h: H, fill: th.bg }];
  const top: Op[] = [];
  const time = Math.min(Math.max(t, 0), s.duration);
  const c: Ctx = { t: time, d: s.duration, m, ops, bottom: caption(top, s.caption, time, m, th), th };
  switch (s.kind) {
    case "plansza":
      plansza(s, c);
      break;
    case "punkty":
      punkty(s, c);
      break;
    case "kroki":
      kroki(s, c);
      break;
    case "wykres":
      wykres(s, c);
      break;
    case "schemat":
      schemat(s, c);
      break;
    case "os-czasu":
      osCzasu(s, c);
      break;
    case "pytanie":
      pytanie(s, c);
      break;
  }
  return [...ops, ...top];
}

/** Która scena trwa w chwili t całego filmiku i ile sekund od jej początku minęło. */
export function sceneAt(scenes: SceneSpec[], t: number): { index: number; local: number } {
  let start = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (t < start + scenes[i].duration) return { index: i, local: Math.max(0, t - start) };
    start += scenes[i].duration;
  }
  const last = scenes.length - 1;
  return { index: last, local: scenes[last]?.duration ?? 0 };
}

export const FADE = 0.3;

/** Klatka całego filmiku w chwili t: aktualna scena, z płynnym przejściem przez tło między scenami. */
export function renderFrame(
  scenes: SceneSpec[],
  t: number,
  m: Measure,
  opts: { fades?: boolean; palette?: Palette } = {},
): Op[] {
  const th = opts.palette ?? DEFAULT_PALETTE;
  if (!scenes.length) return [{ op: "rect", x: 0, y: 0, w: W, h: H, fill: th.bg }];
  const { index, local } = sceneAt(scenes, Math.min(t, totalDuration(scenes)));
  const s = scenes[index];
  const ops = renderScene(s, local, m, th);
  if (opts.fades === false) return ops;
  const f = clamp01(Math.min(local / FADE, (s.duration - local) / FADE));
  if (f >= 1) return ops;
  return [{ op: "rect", x: 0, y: 0, w: W, h: H, fill: th.bg }, ...ops.map((o) => ({ ...o, alpha: (o.alpha ?? 1) * f }))];
}

export interface LayoutProblem {
  /** Element treści, np. „option:2” albo „title”. */
  ref: string;
  /** cut: tekst skrócony „…”; overflow: tekst wychodzi poza kadr albo wchodzi na napis na dole. */
  kind: "cut" | "overflow";
}

/**
 * Sprawdza ostatnią klatkę sceny: czy jakiś tekst został ucięty albo wychodzi poza kadr.
 * Z ostrożną miarą (safeMeasure) to strażnik w parserze, z prawdziwą miarą przeglądarki: kontrola podglądu.
 */
export function layoutProblems(s: SceneSpec, m: Measure): LayoutProblem[] {
  const ops = renderScene(s, s.duration, m);
  const limit = s.caption ? caption([], s.caption, s.duration, m) + 24 : H - 8;
  const found = new Map<string, LayoutProblem>();
  for (const o of ops) {
    if (o.op !== "text" || !o.ref || found.has(o.ref)) continue;
    if (o.cut) {
      found.set(o.ref, { ref: o.ref, kind: "cut" });
      continue;
    }
    const w = m(o.text, o.size, o.weight);
    const left = o.align === "center" ? o.x - w / 2 : o.align === "right" ? o.x - w : o.x;
    const top = o.baseline === "middle" ? o.y - o.size * 0.6 : o.y;
    const bottom = top + o.size * 1.2;
    const floor = o.ref === "caption" ? H : limit;
    if (left < -1 || left + w > W + 1 || top < -1 || bottom > floor + 1) found.set(o.ref, { ref: o.ref, kind: "overflow" });
  }
  return [...found.values()];
}
