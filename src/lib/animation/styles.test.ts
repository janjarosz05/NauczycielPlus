import { describe, expect, it } from "vitest";
import { contrast } from "../color";
import { THEMES } from "../themes";
import { FADE, approxMeasure, H, renderFrame, renderScene, W, type Op } from "./render";
import { totalDuration, type SceneSpec } from "./scene";
import { DEFAULT_STYLE, FILM_STYLES, filmStyle, sketch } from "./styles";

const SCENES: SceneSpec[] = [
  { kind: "plansza", title: "Unia lubelska", subtitle: "historia · klasa 2", duration: 4 },
  { kind: "schemat", title: "Skutki", items: ["Wspólny sejm", "Wolna elekcja"], duration: 6 },
  { kind: "punkty", items: ["Jeden król", "Jedna moneta"], duration: 5 },
];
const TOTAL = totalDuration(SCENES);
const style = (id: string) => FILM_STYLES.find((s) => s.id === id)!;
const frame = (id: string, t: number) => renderFrame(SCENES, t, approxMeasure, { style: style(id) });

/** Wszystkie kształty, także te w grupach. */
const all = (ops: Op[]): Op[] => ops.flatMap((o) => (o.op === "group" ? [o, ...all(o.ops)] : [o]));
/** Ile kadru zasłania pełny prostokąt na całą wysokość. */
const covers = (o: Op) => o.op === "rect" && o.h >= H && (o.alpha ?? 1) === 1 && Math.min(W, o.x + o.w) - Math.max(0, o.x) >= W - 1;

describe("style filmików", () => {
  it("każdy styl ma własną nazwę i różni się od reszty ruchem albo wyglądem, nie tylko nazwą", () => {
    expect(new Set(FILM_STYLES.map((s) => s.id)).size).toBe(FILM_STYLES.length);
    const looks = FILM_STYLES.map((s) => [s.enter, s.backdrop, s.heading, s.cards, s.change].join("|"));
    expect(new Set(looks).size).toBe(FILM_STYLES.length);
    expect(new Set(FILM_STYLES.map((s) => s.backdrop)).size).toBe(FILM_STYLES.length);
  });

  it("stary filmik bez stylu i styl z nowszej wersji aplikacji grają jako spokojny", () => {
    expect(filmStyle(undefined)).toBe(DEFAULT_STYLE);
    expect(filmStyle("neon")).toBe(DEFAULT_STYLE);
    expect(filmStyle("kino").name).toBe("Kino");
    expect(renderFrame(SCENES, 5, approxMeasure)).toEqual(frame("spokojny", 5));
  });

  it.each(FILM_STYLES.map((s) => s.id))("%s: każda klatka zaczyna się od pełnego tła, a ruch jest powtarzalny", (id) => {
    for (let t = 0; t <= TOTAL; t += 0.1) {
      const ops = frame(id, t);
      expect(covers(ops[0]), `t=${t.toFixed(1)}`).toBe(true);
      expect(frame(id, t)).toEqual(ops);
    }
  });

  it.each(FILM_STYLES.map((s) => s.id))("%s: w środku sceny nie widać przejścia, a na początku następnej już tak", (id) => {
    const still = renderScene(SCENES[1], 3, approxMeasure, undefined, style(id));
    const middle = all(frame(id, 4 + 3)).filter((o) => o.op !== "group");
    for (const o of still) expect(middle).toContainEqual(o);
    expect(frame(id, 4.1)).not.toEqual(renderScene(SCENES[1], 0.1, approxMeasure, undefined, style(id)));
  });

  it("zeszyt: nowa kartka nasuwa się z prawej na poprzednią scenę", () => {
    const at = (t: number) => frame("zeszyt", t).find((o) => o.op === "group") as Extract<Op, { op: "group" }>;
    expect(at(4.02).dx).toBeGreaterThan(W * 0.9);
    expect(at(4.4).dx).toBeLessThan(W * 0.2);
    expect(all(frame("zeszyt", 4.1)).some((o) => o.op === "text" && o.text === "Unia lubelska")).toBe(true);
    expect(frame("zeszyt", 4.6).some((o) => o.op === "group")).toBe(false);
  });

  it("dynamiczny: na granicy scen plansza zasłania cały kadr, więc zmiany treści nie widać", () => {
    expect(frame("dynamiczny", 4 - 0.001).some((o, i) => i > 0 && covers(o))).toBe(true);
    expect(frame("dynamiczny", 4).some((o, i) => i > 0 && covers(o))).toBe(true);
  });

  it("kino: zbliżenie kończy się na pełnym kadrze, a czarne pasy są cały czas", () => {
    const zoom = (t: number) => all(frame("kino", t)).find((o) => o.op === "group") as Extract<Op, { op: "group" }>;
    expect(zoom(0.5).scale).toBeLessThan(0.97);
    expect(zoom(TOTAL).scale).toBe(1);
    for (const t of [0, 2, 4, 9, TOTAL]) expect(frame("kino", t).slice(-2).every((o) => o.op === "rect" && o.fill === "#000000")).toBe(true);
  });

  it("filmik w każdym stylu kończy się wygaszeniem, a pojedyncza scena bez przejść pokazuje całą treść", () => {
    for (const st of FILM_STYLES) {
      expect(renderFrame(SCENES, TOTAL - FADE / 2, approxMeasure, { style: st }).some((o) => o.op !== "group" && (o.alpha ?? 1) > 0 && (o.alpha ?? 1) < 1), st.name).toBe(true);
      const single = all(renderFrame([SCENES[1]], 6, approxMeasure, { style: st, fades: false }));
      expect(single.some((o) => o.op === "text" && o.text === "Wspólny sejm" && (o.alpha ?? 1) === 1), st.name).toBe(true);
    }
  });

  it("tytuł zakreślony markerem jest czytelny w każdym motywie", () => {
    for (const t of THEMES) expect(contrast(t.colors.ink, t.colors.accentSoft), t.name).toBeGreaterThanOrEqual(4.5);
  });

  it("kreska jak ręką trzyma się blisko prostej", () => {
    const pts = sketch([[0, 0], [400, 0]], 3);
    expect(pts.length).toBeGreaterThan(10);
    for (const [x, y] of pts) {
      expect(Math.abs(y)).toBeLessThan(3);
      expect(x).toBeGreaterThanOrEqual(-0.01);
      expect(x).toBeLessThanOrEqual(400.01);
    }
  });
});
