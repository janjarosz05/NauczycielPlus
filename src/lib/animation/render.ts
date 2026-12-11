/**
 * Silnik animacji. Czysta funkcja: (scena, chwila t) -> lista prostych kształtów do narysowania.
 *
 * Silnik niczego nie rysuje sam i nie zna przeglądarki: kształty maluje paint.ts na płótnie
 * (canvas). Dzięki temu ten sam kod daje podgląd w edytorze, plik wideo i testy bez przeglądarki.
 */
import { parseExpr, prettyFormula } from "./expr";
import { LETTERS, totalDuration, type SceneSpec } from "./scene";

export const W = 1280;
export const H = 720;

export const THEME = {
  bg: "#F7F5EF",
  ink: "#1F2A27",
  muted: "#5F6B66",
  accent: "#2F5D50",
  accentSoft: "#DCE8E3",
  highlight: "#E9B44C",
  good: "#2E7D4F",
  goodSoft: "#DDF0E4",
  grid: "#E2DED3",
  white: "#FFFFFF",
  caption: "#1F2A27",
};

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

/** Dobiera rozmiar liter tak, żeby tekst zmieścił się w `maxLines` liniach. W ostateczności skraca go „…”. */
export function fit(
  text: string,
  max: number,
  size: number,
  minSize: number,
  maxLines: number,
  weight: Weight,
  m: Measure,
): { lines: string[]; size: number } {
  let s = size;
  let lines = wrap(text, max, s, weight, m);
  while (lines.length > maxLines && s > minSize) {
    s = Math.max(minSize, s - 2);
    lines = wrap(text, max, s, weight, m);
  }
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last.length > 1 && m(`${last}…`, s, weight) > max) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return { lines, size: s };
}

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
}

const LEFT = 80;
const RIGHT = W - 80;

function textOp(c: Ctx, o: Omit<Extract<Op, { op: "text" }>, "op">) {
  c.ops.push({ op: "text", ...o });
}

/** Nagłówek sceny z akcentem pod spodem. Zwraca, od jakiej wysokości zaczyna się treść. */
function header(c: Ctx, title: string | undefined): number {
  if (!title) return 72;
  const p = appear(c.t, 0, 0.6);
  const { lines, size } = fit(title, RIGHT - LEFT, 46, 30, 2, 700, c.m);
  const lh = size * 1.2;
  lines.forEach((ln, i) =>
    textOp(c, { x: LEFT, y: 52 + i * lh + (1 - p) * 14, text: ln, size, weight: 700, color: THEME.ink, alpha: p }),
  );
  const y = 52 + lines.length * lh + 12;
  c.ops.push({ op: "rect", x: LEFT, y, w: 120 * appear(c.t, 0.2, 0.7), h: 6, r: 3, fill: THEME.highlight });
  return y + 44;
}

/** Napis na dole ekranu. Liczony najpierw (żeby treść go omijała), rysowany na końcu (na wierzchu). */
function caption(out: Op[], text: string | undefined, t: number, m: Measure): number {
  if (!text) return H - 56;
  const { lines, size } = fit(text, W - 260, 28, 20, 2, 500, m);
  const lh = size * 1.3;
  const width = Math.max(...lines.map((l) => m(l, size, 500))) + 64;
  const h = lines.length * lh + 30;
  const y = H - h - 28;
  const p = appear(t, 0.3, 0.5);
  out.push({ op: "rect", x: (W - width) / 2, y, w: width, h, r: 14, fill: THEME.caption, alpha: 0.9 * p });
  lines.forEach((ln, i) =>
    out.push({
      op: "text",
      x: W / 2,
      y: y + 15 + i * lh,
      text: ln,
      size,
      weight: 500,
      color: THEME.white,
      align: "center",
      alpha: p,
    }),
  );
  return y - 24;
}

function plansza(s: Extract<SceneSpec, { kind: "plansza" }>, c: Ctx) {
  c.ops.push({ op: "rect", x: 0, y: 0, w: W, h: H, fill: THEME.accent });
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
      color: THEME.white,
      align: "center",
      alpha: p,
    }),
  );
  const lineY = top + title.lines.length * lh + 16;
  const lw = 160 * appear(c.t, 0.5, 0.6);
  c.ops.push({ op: "rect", x: W / 2 - lw / 2, y: lineY, w: lw, h: 5, r: 2.5, fill: THEME.highlight });
  if (sub) {
    const q = appear(c.t, 0.8, 0.6);
    sub.lines.forEach((ln, i) =>
      textOp(c, {
        x: W / 2,
        y: lineY + 36 + i * sub.size * 1.35,
        text: ln,
        size: sub.size,
        color: THEME.accentSoft,
        align: "center",
        alpha: q,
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
    c.ops.push({ op: "circle", x: LEFT + 14, y: y + size * 0.6, r: 10 * (0.4 + 0.6 * p), fill: THEME.accent, alpha: p });
    lines.forEach((ln, j) =>
      textOp(c, { x: textX + (1 - p) * 24, y: y + j * size * 1.25, text: ln, size, color: THEME.ink, alpha: p }),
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
      c.ops.push({ op: "rect", x: LEFT - 16, y, w: RIGHT - LEFT + 32, h, r: 12, fill: THEME.accentSoft, alpha: p });
    }
    if (i === last) {
      const q = appear(c.t, times[last] + 0.9, 0.4);
      c.ops.push({ op: "rect", x: LEFT - 16, y, w: RIGHT - LEFT + 32, h, r: 12, stroke: THEME.highlight, lw: 4, alpha: q });
    }
    const cy = y + h / 2;
    c.ops.push({ op: "circle", x: LEFT + 16, y: cy, r: 17, fill: THEME.accent, alpha: p });
    textOp(c, { x: LEFT + 16, y: cy, text: String(i + 1), size: 18, weight: 700, color: THEME.white, align: "center", baseline: "middle", alpha: p });
    const textTop = cy - (r.lines.length * size * 1.2) / 2 + size * 0.08;
    r.lines.forEach((ln, j) =>
      textOp(c, {
        x: textX,
        y: textTop + j * size * 1.2 + (1 - p) * 10,
        text: ln,
        size,
        weight: 600,
        color: THEME.ink,
        alpha: p * (active > i ? 0.78 : 1),
      }),
    );
    if (r.note) {
      const nt = r.note;
      const q = appear(c.t, times[i] + 0.3, 0.5);
      const noteTop = cy - (nt.lines.length * nt.size * 1.25) / 2;
      nt.lines.forEach((ln, j) =>
        textOp(c, { x: noteX, y: noteTop + j * nt.size * 1.25, text: ln, size: nt.size, italic: true, color: THEME.muted, alpha: q }),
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
  const xs = ticks(x0, x1, niceStep(x1 - x0, 10));
  const ys = ticks(y0, y1, niceStep(y1 - y0, 6));
  for (const v of xs) c.ops.push({ op: "line", pts: [[sx(v), box.y], [sx(v), box.y + box.h]], color: THEME.grid, lw: 1.5, alpha: g });
  for (const v of ys) c.ops.push({ op: "line", pts: [[box.x, sy(v)], [box.x + box.w, sy(v)]], color: THEME.grid, lw: 1.5, alpha: g });

  // Osie przez zero, a jeśli zera nie ma w zakresie: przy brzegu wykresu.
  const axisY = y0 <= 0 && y1 >= 0 ? sy(0) : y0 > 0 ? box.y + box.h : box.y;
  const axisX = x0 <= 0 && x1 >= 0 ? sx(0) : x0 > 0 ? box.x : box.x + box.w;
  const a = appear(c.t, 0.2, 0.8);
  c.ops.push({ op: "line", pts: [[box.x - 10, axisY], [box.x - 10 + (box.w + 34) * a, axisY]], color: THEME.ink, lw: 3, head: a > 0.98, alpha: g });
  c.ops.push({ op: "line", pts: [[axisX, box.y + box.h + 10], [axisX, box.y + box.h + 10 - (box.h + 34) * a]], color: THEME.ink, lw: 3, head: a > 0.98, alpha: g });
  textOp(c, { x: box.x + box.w + 24, y: axisY + 12, text: "x", size: 24, italic: true, weight: 600, color: THEME.ink, alpha: a });
  textOp(c, { x: axisX - 30, y: box.y - 30, text: "y", size: 24, italic: true, weight: 600, color: THEME.ink, alpha: a });

  const tickAlpha = appear(c.t, 0.6, 0.6);
  const labelBelow = axisY + 30 < box.y + box.h + 34;
  for (const v of xs) {
    if (Math.abs(v) < 1e-9 && axisX === sx(0)) continue;
    textOp(c, { x: sx(v), y: labelBelow ? axisY + 10 : axisY - 30, text: formatNumber(v), size: 20, color: THEME.muted, align: "center", alpha: tickAlpha });
  }
  for (const v of ys) {
    if (Math.abs(v) < 1e-9) continue;
    textOp(c, { x: axisX - 10, y: sy(v), text: formatNumber(v), size: 20, color: THEME.muted, align: "right", baseline: "middle", alpha: tickAlpha });
  }
  if (x0 <= 0 && x1 >= 0 && y0 <= 0 && y1 >= 0) {
    textOp(c, { x: sx(0) - 10, y: sy(0) + 10, text: "0", size: 20, color: THEME.muted, align: "right", alpha: tickAlpha });
  }

  // Wykres rysuje się od lewej do prawej.
  const drawStart = 1;
  const drawLen = Math.max(1.5, c.d * 0.4);
  const prog = easeInOut((c.t - drawStart) / drawLen);
  const N = 400;
  const upto = Math.floor(N * prog);
  const spanY = y1 - y0;
  let seg: [number, number][] = [];
  const flush = () => {
    if (seg.length > 1) c.ops.push({ op: "line", pts: seg, color: THEME.accent, lw: 5, clip: box });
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

  // Punkty pojawiają się po narysowaniu wykresu. Opisy układamy z góry, żeby na siebie nie wchodziły.
  const pointsAt = drawStart + drawLen + 0.3;
  const labels = placeLabels(
    s.points.map((pt) => ({
      x: sx(pt.x),
      y: sy(pt.y),
      w: c.m(`(${formatNumber(pt.x)}; ${formatNumber(pt.y)})${pt.label ? ` ${pt.label}` : ""}`, 22, 600) + 20,
    })),
    box,
  );
  s.points.forEach((pt, i) => {
    const p = appear(c.t, pointsAt + i * 0.7, 0.45);
    if (p <= 0) return;
    const px = sx(pt.x);
    const py = sy(pt.y);
    c.ops.push({ op: "line", pts: [[px, py], [px, axisY]], color: THEME.muted, lw: 2, dash: [6, 6], alpha: p * 0.8 });
    c.ops.push({ op: "line", pts: [[px, py], [axisX, py]], color: THEME.muted, lw: 2, dash: [6, 6], alpha: p * 0.8 });
    c.ops.push({ op: "circle", x: px, y: py, r: 10 * p, fill: THEME.highlight, stroke: THEME.white, lw: 3 });
    const label = `(${formatNumber(pt.x)}; ${formatNumber(pt.y)})${pt.label ? ` ${pt.label}` : ""}`;
    const { x: lx, y: ly, w: lw } = labels[i];
    c.ops.push({ op: "rect", x: lx, y: ly, w: lw, h: LABEL_H, r: 8, fill: THEME.white, stroke: THEME.grid, lw: 1.5, alpha: p });
    textOp(c, { x: lx + 10, y: ly + LABEL_H / 2, text: label, size: 22, weight: 600, color: THEME.ink, baseline: "middle", alpha: p });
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
  const rows = n <= 4 ? 1 : 2;
  const perRow = Math.ceil(n / rows);
  const gap = 84;
  const boxW = (RIGHT - LEFT - (perRow - 1) * gap) / perRow;
  const rowGap = 70;
  let size = 30;
  let fitted = s.items.map((it) => fit(it, boxW - 36, size, size, 4, 600, c.m));
  const maxLines = () => Math.max(...fitted.map((f) => f.lines.length));
  const tooTall = () => rows * (maxLines() * size * 1.25 + 44) + (rows - 1) * rowGap > c.bottom - top;
  while ((fitted.some((f) => f.lines.at(-1)?.endsWith("…")) || tooTall()) && size > 18) {
    size -= 2;
    fitted = s.items.map((it) => fit(it, boxW - 36, size, size, 4, 600, c.m));
  }
  const boxH = maxLines() * size * 1.25 + 44;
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
      if (q > 0) c.ops.push({ op: "line", pts: partial(pts, q), color: THEME.accent, lw: 4, head: q >= 1 });
    }
    const p = appear(c.t, times[i], 0.5);
    const lift = (1 - p) * 16;
    c.ops.push({ op: "rect", x: b.x, y: b.y + lift, w: boxW, h: boxH, r: 16, fill: THEME.white, stroke: THEME.accent, lw: 3, alpha: p });
    const f = fitted[i];
    const lh = size * 1.25;
    const ty = b.y + lift + boxH / 2 - (f.lines.length * lh) / 2 + size * 0.1;
    f.lines.forEach((ln, j) =>
      textOp(c, { x: b.x + boxW / 2, y: ty + j * lh, text: ln, size, weight: 600, color: THEME.ink, align: "center", alpha: p }),
    );
  });
}

function osCzasu(s: Extract<SceneSpec, { kind: "os-czasu" }>, c: Ctx) {
  const top = header(c, s.title);
  const n = s.events.length;
  const x0 = LEFT + 20;
  const x1 = RIGHT - 20;
  const lineY = top + Math.max(90, (c.bottom - top) * 0.36);
  const lp = appear(c.t, 0.3, 1);
  c.ops.push({ op: "line", pts: [[x0, lineY], [x0 + (x1 - x0) * lp, lineY]], color: THEME.accent, lw: 6, head: lp > 0.98 });
  const slot = (x1 - x0) / n;
  const times = stagger(n, 1.2, c.d);
  s.events.forEach((e, i) => {
    const p = appear(c.t, times[i], 0.5);
    const cx = x0 + slot * (i + 0.5);
    c.ops.push({ op: "circle", x: cx, y: lineY, r: 14 * (0.5 + 0.5 * p), fill: THEME.highlight, stroke: THEME.white, lw: 4, alpha: p });
    const date = fit(e.date, slot - 16, 36, 18, 1, 700, c.m);
    textOp(c, { x: cx, y: lineY - 34 - date.size * 1.1 - (1 - p) * 10, text: date.lines[0], size: date.size, weight: 700, color: THEME.accent, align: "center", alpha: p });
    const label = fit(e.label, slot - 20, 28, 16, 4, 400, c.m);
    const maxLabelH = c.bottom - (lineY + 36);
    const lines = label.lines.slice(0, Math.max(1, Math.floor(maxLabelH / (label.size * 1.3))));
    lines.forEach((ln, j) =>
      textOp(c, {
        x: cx,
        y: lineY + 36 + j * label.size * 1.3 + (1 - p) * 10,
        text: ln,
        size: label.size,
        color: THEME.ink,
        align: "center",
        alpha: p,
      }),
    );
  });
}

function pytanie(s: Extract<SceneSpec, { kind: "pytanie" }>, c: Ctx) {
  const p0 = appear(c.t, 0, 0.5);
  const tag = "PYTANIE DO KLASY";
  const tagW = c.m(tag, 18, 700) + 36;
  c.ops.push({ op: "rect", x: LEFT, y: 44, w: tagW, h: 38, r: 19, fill: THEME.accent, alpha: p0 });
  textOp(c, { x: LEFT + 18, y: 63, text: tag, size: 18, weight: 700, color: THEME.white, baseline: "middle", alpha: p0 });

  const q = fit(s.question || " ", RIGHT - LEFT - 150, 42, 26, 3, 700, c.m);
  const qa = appear(c.t, 0.1, 0.6);
  q.lines.forEach((ln, i) =>
    textOp(c, { x: LEFT, y: 104 + i * q.size * 1.2 + (1 - qa) * 12, text: ln, size: q.size, weight: 700, color: THEME.ink, alpha: qa }),
  );

  const n = s.options.length;
  const grid = n === 4;
  const cols = grid ? 2 : 1;
  const gap = 22;
  const optW = grid ? (RIGHT - LEFT - gap) / 2 : RIGHT - LEFT;
  const startY = 104 + q.lines.length * q.size * 1.2 + 34;
  const rowsCount = Math.ceil(n / cols);
  let size = 34;
  let fitted = s.options.map((o) => fit(o, optW - 120, size, size, 2, 400, c.m));
  const optH = () => Math.max(...fitted.map((f) => f.lines.length)) * size * 1.25 + 48;
  while (rowsCount * (optH() + gap) - gap > c.bottom - startY && size > 18) {
    size -= 2;
    fitted = s.options.map((o) => fit(o, optW - 120, size, size, 2, 400, c.m));
  }
  const h = optH();

  const optsAt = (i: number) => 0.8 + i * 0.35;
  const thinkFrom = optsAt(n - 1) + 0.6;
  const reveal = Math.max(thinkFrom + 2, c.d - 2.5);
  const r = appear(c.t, reveal, 0.5);

  s.options.forEach((o, i) => {
    const p = appear(c.t, optsAt(i), 0.45);
    const x = LEFT + (i % cols) * (optW + gap);
    const y = startY + Math.floor(i / cols) * (h + gap) + (1 - p) * 14;
    const correct = i === s.answer;
    const fade = correct ? 1 : 1 - 0.55 * r;
    c.ops.push({ op: "rect", x, y, w: optW, h, r: 14, fill: THEME.white, stroke: THEME.grid, lw: 2, alpha: p * fade });
    if (correct) c.ops.push({ op: "rect", x, y, w: optW, h, r: 14, fill: THEME.goodSoft, stroke: THEME.good, lw: 4, alpha: r });
    c.ops.push({ op: "circle", x: x + 42, y: y + h / 2, r: 24, fill: correct && r > 0.5 ? THEME.good : THEME.accent, alpha: p * fade });
    textOp(c, { x: x + 42, y: y + h / 2, text: LETTERS[i], size: 24, weight: 700, color: THEME.white, align: "center", baseline: "middle", alpha: p * fade });
    const f = fitted[i];
    const ty = y + h / 2 - (f.lines.length * size * 1.25) / 2 + size * 0.1;
    f.lines.forEach((ln, j) =>
      textOp(c, { x: x + 86, y: ty + j * size * 1.25, text: ln, size, color: THEME.ink, alpha: p * fade }),
    );
    if (correct) textOp(c, { x: x + optW - 22, y: y + h / 2, text: "✓", size: 34, weight: 700, color: THEME.good, align: "right", baseline: "middle", alpha: r });
  });

  // Czas do namysłu: odliczanie w rogu.
  if (c.t >= thinkFrom && c.t < reveal + 0.5) {
    const k = appear(c.t, thinkFrom, 0.4) * (1 - appear(c.t, reveal, 0.5));
    const cx = RIGHT - 34;
    const cy = 64;
    const left = clamp01((reveal - c.t) / (reveal - thinkFrom));
    c.ops.push({ op: "circle", x: cx, y: cy, r: 30, stroke: THEME.grid, lw: 8, alpha: k });
    c.ops.push({ op: "arc", x: cx, y: cy, r: 30, from: -Math.PI / 2, to: -Math.PI / 2 + Math.PI * 2 * left, color: THEME.highlight, lw: 8, alpha: k });
    textOp(c, { x: cx, y: cy, text: String(Math.max(1, Math.ceil(reveal - c.t))), size: 24, weight: 700, color: THEME.ink, align: "center", baseline: "middle", alpha: k });
    textOp(c, { x: cx - 48, y: cy, text: "Pomyśl…", size: 22, color: THEME.muted, align: "right", baseline: "middle", alpha: k });
  }
}

/** Jedna scena w chwili t (w sekundach od początku sceny). */
export function renderScene(s: SceneSpec, t: number, m: Measure): Op[] {
  const ops: Op[] = [{ op: "rect", x: 0, y: 0, w: W, h: H, fill: THEME.bg }];
  const top: Op[] = [];
  const time = Math.min(Math.max(t, 0), s.duration);
  const c: Ctx = { t: time, d: s.duration, m, ops, bottom: caption(top, s.caption, time, m) };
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
export function renderFrame(scenes: SceneSpec[], t: number, m: Measure, opts: { fades?: boolean } = {}): Op[] {
  if (!scenes.length) return [{ op: "rect", x: 0, y: 0, w: W, h: H, fill: THEME.bg }];
  const { index, local } = sceneAt(scenes, Math.min(t, totalDuration(scenes)));
  const s = scenes[index];
  const ops = renderScene(s, local, m);
  if (opts.fades === false) return ops;
  const f = clamp01(Math.min(local / FADE, (s.duration - local) / FADE));
  if (f >= 1) return ops;
  return [{ op: "rect", x: 0, y: 0, w: W, h: H, fill: THEME.bg }, ...ops.map((o) => ({ ...o, alpha: (o.alpha ?? 1) * f }))];
}
