/** Geometria slajdów na losowej treści: nic nie wychodzi poza slajd i żadne pola tekstowe na siebie nie wchodzą. */
import { describe, expect, it } from "vitest";
import { THEMES } from "../themes";
import type { SlideDraft, SlideLayout } from "../types";
import { readSlide } from "./layouts";
import { bodyArea, bodyShapes, pointsBox, titleBox, type SlideShape } from "./shapes";

const slideShapes = (d: Pick<SlideDraft, "bullets" | "layout">, theme: (typeof THEMES)[number]) => bodyShapes(readSlide(d), theme);

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
const r = random(20261221);
const WORDS = "unia lubelska Rzeczpospolita szlachta sejm król w i na bitwa przedsiębiorczość konstytucja prawo głosu podatki Konstantynopolitańczykowianka 1569 trójporozumienie władza".split(" ");
const text = (max: number) => {
  let out = "";
  const target = 3 + r() * max;
  while (out.length < target) out = `${out} ${WORDS[Math.floor(r() * WORDS.length)]}`.trim();
  return out;
};
const many = (lo: number, hi: number, f: (i: number) => string) => Array.from({ length: lo + Math.floor(r() * (hi - lo + 1)) }, (_, i) => f(i));

const MAKE: Record<Exclude<SlideLayout, "punkty">, () => string[]> = {
  "os-czasu": () => many(2, 6, (i) => `${900 + i * 100} | ${text(70)}`),
  schemat: () => many(2, 6, () => text(60)),
  porownanie: () => [`${text(20)} | ${text(20)}`, ...many(1, 6, () => `${text(70)} | ${text(70)}`)],
  cytat: () => [text(320), `źródło: ${text(60)}`, text(90)],
  pytanie: () => [text(120), ...(r() < 0.2 ? [] : many(2, 4, (i) => `${i === 1 ? "✓ " : ""}${text(60)}`))],
};

/** Prostokąt kształtu z tekstem (tabela to jeden prostokąt). */
const rect = (s: SlideShape) =>
  s.type === "table"
    ? { x: s.x, y: s.y, w: s.w, h: s.rows.reduce((sum, row) => sum + row.h, 0) }
    : s.type === "box"
      ? { x: s.x, y: s.y, w: s.w, h: s.h }
      : { x: Math.min(s.x1, s.x2), y: Math.min(s.y1, s.y2), w: Math.abs(s.x2 - s.x1), h: Math.abs(s.y2 - s.y1) };

describe.each(Object.keys(MAKE) as (keyof typeof MAKE)[])("kształty: %s", (layout) => {
  it("mieszczą się na slajdzie, a teksty na siebie nie wchodzą", () => {
    const bad: string[] = [];
    let drawn = 0;
    for (let i = 0; i < 120; i++) {
      const theme = THEMES[i % THEMES.length];
      const bullets = MAKE[layout]();
      const d = slideShapes({ bullets, layout }, theme);
      if (!d) {
        bad.push(`nie narysowano: ${bullets.join(" / ")}`);
        continue;
      }
      if (d.overflow) continue; // wtedy karta slajdu mówi o tym wprost (check.ts)
      drawn++;
      const area = bodyArea(theme);
      const eps = 0.02;
      for (const s of d.shapes) {
        const b = rect(s);
        if (b.x < area.x - eps || b.y < area.y - eps || b.x + b.w > area.x + area.w + eps || b.y + b.h > area.y + area.h + eps)
          bad.push(`poza miejscem na treść (${theme.id}): ${JSON.stringify(b)} | ${bullets.join(" / ")}`);
      }
      const texts = d.shapes.filter((s) => s.type === "table" || (s.type === "box" && s.text)).map(rect);
      texts.forEach((a, j) =>
        texts.slice(j + 1).forEach((b) => {
          if (a.x < b.x + b.w - eps && b.x < a.x + a.w - eps && a.y < b.y + b.h - eps && b.y < a.y + a.h - eps)
            bad.push(`nakładają się (${theme.id}): ${JSON.stringify([a, b])} | ${bullets.join(" / ")}`);
        }),
      );
    }
    expect(bad.slice(0, 5), bad.slice(0, 5).join("\n")).toEqual([]);
    expect(drawn).toBeGreaterThan(80);
  });
});

describe("tytuł i zwykłe punkty", () => {
  it("krótkie dostają duże litery, długie mniejsze, a za długie są zgłoszone", () => {
    for (const theme of THEMES) {
      expect(pointsBox(["Raz", "Dwa", "Trzy"], theme).rows[0].size).toBeGreaterThanOrEqual(26);
      const long = pointsBox(Array.from({ length: 6 }, () => text(130)), theme);
      expect(long.overflow).toBe(false);
      expect(pointsBox(Array.from({ length: 8 }, () => "bardzo długi punkt ".repeat(16)), theme).overflow).toBe(true);
      expect(titleBox("Unia lubelska", theme).text.size).toBeGreaterThanOrEqual(32);
      expect(titleBox("Dlaczego Rzeczpospolita nie obroniła się przed rozbiorami, mimo że uchwaliła konstytucję i zmieniła ustrój państwa?", theme).text.size).toBeLessThan(32);
    }
  });
});

describe("kształty: szczegóły", () => {
  const shapes = (layout: SlideLayout, bullets: string[]) => slideShapes({ layout, bullets }, THEMES[0])?.shapes ?? [];
  const texts = (list: SlideShape[]) =>
    list.flatMap((s) => (s.type === "table" ? s.rows.flatMap((row) => row.cells.map((c) => c.text)) : s.type === "box" && s.text ? [s.text.text] : []));

  it("zwykłe punkty nie mają kształtów (to jedno pole tekstowe)", () => {
    expect(slideShapes({ bullets: ["a", "b"] }, THEMES[0])).toBeNull();
  });

  it("schemat z pięcioma etapami ma strzałkę do każdego następnego", () => {
    const list = shapes("schemat", ["a", "b", "c", "d", "e"]);
    expect(list.filter((s) => s.type === "line" && s.arrow)).toHaveLength(4);
  });

  it("slajd z pytaniem nie zdradza poprawnej odpowiedzi", () => {
    const list = shapes("pytanie", ["Kiedy?", "1385", "✓ 1569"]);
    expect(texts(list)).toEqual(["Kiedy?", "A", "1385", "B", "1569"]);
    const boxes = list.filter((s) => s.type === "box" && s.stroke);
    expect(new Set(boxes.map((s) => s.type === "box" && `${s.fill}${s.stroke}`)).size).toBe(1);
  });

  it("cytat dostaje jeden polski cudzysłów, nawet gdy ktoś go już wpisał", () => {
    expect(texts(shapes("cytat", ['"Naród i my"']))[0]).toBe("„Naród i my”");
  });
});
