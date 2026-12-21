import { describe, expect, it } from "vitest";
import { parseScene } from "./code";
import { approxMeasure, fit, formatNumber, H, niceStep, renderFrame, renderScene, sceneAt, W, wrap, type Op } from "./render";
import type { SceneSpec } from "./scene";
import { DEFAULT_THEME, ownToTheme, THEMES } from "../themes";

/** Gotowe motywy i dwa własne nauczyciela (jasny i ciemny), żeby filmiki sprawdzać w każdym rodzaju motywu. */
const LOOKS = [
  ...THEMES,
  ownToTheme({
    id: "wlasny-szkola",
    name: "Barwy szkoły",
    base: { bg: "#FFFFFF", ink: "#1B1B3A", accent: "#003B8E", highlight: "#F2B705", cover: "#7A0019" },
    font: "serif",
    deco: "side",
  }),
  ownToTheme({
    id: "wlasny-kosmos",
    name: "Kosmos",
    base: { bg: "#0B1026", ink: "#E8ECFF", accent: "#FFD166", highlight: "#EF476F", cover: "#000000" },
    font: "sans",
    deco: "band",
  }),
];

const scene = (code: string): SceneSpec => {
  const r = parseScene(code);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.scene;
};

const ALL: SceneSpec[] = [
  scene("rodzaj: plansza\ntytuł: Fotosynteza, czyli jak rośliny wytwarzają pokarm\npodtytuł: biologia · klasa 7\nnapis: Zaczynamy!"),
  scene("rodzaj: punkty\ntytuł: Pojęcia\n- Chlorofil to zielony barwnik\n- Światło dostarcza energii\n- Powstaje glukoza i tlen"),
  scene("rodzaj: kroki\ntytuł: Równanie\n- 2x + 3 = 11\n- 2x = 8 | odejmuję 3\n- x = 4 | dzielę przez 2\nnapis: Sprawdź wynik."),
  scene("rodzaj: wykres\nfunkcja: x^2 - 2x - 3\nx: -3..5\npunkt: -1; 0 | miejsce zerowe\npunkt: 1; -4 | wierzchołek"),
  scene("rodzaj: wykres\nfunkcja: tg(x)\nx: -3..3\ny: -5..5"),
  scene("rodzaj: schemat\ntytuł: Obieg wody\n- Parowanie\n- Skraplanie\n- Opady\n- Spływ\n- Wsiąkanie"),
  scene("rodzaj: oś czasu\ntytuł: Piastowie\n- 966 | Chrzest Polski\n- 1000 | Zjazd gnieźnieński\n- 1025 | Koronacja Bolesława Chrobrego"),
  scene("rodzaj: pytanie\npytanie: Co powstaje w fotosyntezie?\n- Glukoza i tlen\n- Dwutlenek węgla\n- Azot\n- Woda\nodpowiedź: A"),
];

const visibleText = (ops: Op[]) =>
  ops.filter((o): o is Extract<Op, { op: "text" }> => o.op === "text" && (o.alpha ?? 1) > 0.5).map((o) => o.text);

describe("oś x wykresu", () => {
  const labels = (code: string) => {
    const s = scene(code);
    return visibleText(renderScene(s, s.duration, approxMeasure));
  };

  it("sinus ma podziałkę π/2, π, 3π/2, 2π, a punkt podpis z π", () => {
    const t = labels("rodzaj: wykres\nfunkcja: sin(x)\nx: 0..2π\npunkt: π/2; 1 | maksimum");
    expect(t).toEqual(expect.arrayContaining(["π/2", "π", "3π/2", "2π", "(π/2; 1) maksimum"]));
    expect(t).not.toContain("1,5");
    expect(t).not.toContain("(1,57; 1) maksimum");
  });

  it("wzór w stopniach ma podziałkę 90°, 180°, 270°, 360°", () => {
    const t = labels("rodzaj: wykres\nfunkcja: sin(x°)\nx: 0..360\npunkt: 90; 1 | maksimum");
    expect(t).toEqual(expect.arrayContaining(["90°", "180°", "270°", "360°", "(90°; 1) maksimum"]));
  });

  it("zwykła funkcja zostaje przy zwykłych liczbach", () => {
    const t = labels("rodzaj: wykres\nfunkcja: 2x + 1\nx: -5..5");
    expect(t).toEqual(expect.arrayContaining(["−4", "−2", "2", "4"]));
    expect(t.some((l) => l.includes("π") || l.includes("°"))).toBe(false);
  });
});

describe("silnik animacji", () => {
  it("jest deterministyczny: ta sama scena i chwila dają ten sam obraz", () => {
    for (const s of ALL) expect(renderScene(s, 1.7, approxMeasure)).toEqual(renderScene(s, 1.7, approxMeasure));
  });

  it("odsłania treść w czasie: na końcu sceny widać więcej niż na początku", () => {
    for (const s of ALL) {
      const start = visibleText(renderScene(s, 0, approxMeasure)).length;
      const end = visibleText(renderScene(s, s.duration, approxMeasure)).length;
      expect(end, s.kind).toBeGreaterThan(start);
    }
  });

  it("niczego nie rysuje poza kadrem 1280×720", () => {
    for (const s of ALL) {
      for (const t of [0, 1, s.duration / 2, s.duration]) {
        for (const o of renderScene(s, t, approxMeasure)) {
          if (o.op === "text") {
            expect(o.x, `${s.kind} ${o.text}`).toBeGreaterThanOrEqual(0);
            expect(o.x, `${s.kind} ${o.text}`).toBeLessThanOrEqual(W);
            expect(o.y, `${s.kind} ${o.text}`).toBeGreaterThanOrEqual(0);
            expect(o.y + o.size, `${s.kind} ${o.text}`).toBeLessThanOrEqual(H);
          }
          if (o.op === "rect" || o.op === "circle") {
            expect(o.x, s.kind).toBeGreaterThanOrEqual(0);
            expect(o.y, s.kind).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });

  it("w pytaniu pokazuje poprawną odpowiedź dopiero pod koniec", () => {
    const q = ALL[7];
    const hasCheck = (t: number) => visibleText(renderScene(q, t, approxMeasure)).includes("✓");
    expect(hasCheck(2)).toBe(false);
    expect(hasCheck(q.duration)).toBe(true);
  });

  it("łamie i dopasowuje tekst do szerokości", () => {
    const lines = wrap("Ala ma kota a kot ma Alę", 100, 20, 400, approxMeasure);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(approxMeasure(l, 20)).toBeLessThanOrEqual(100);
    const f = fit("bardzo długi tekst ".repeat(20), 300, 40, 20, 2, 400, approxMeasure);
    expect(f.lines).toHaveLength(2);
    expect(f.size).toBe(20);
    expect(f.lines[1].endsWith("…")).toBe(true);
  });

  it("liczby na osiach po polsku, podziałka co 1, 2 albo 5", () => {
    expect(formatNumber(-0.5)).toBe("−0,5");
    expect(formatNumber(2)).toBe("2");
    expect(niceStep(10, 10)).toBe(1);
    expect(niceStep(14.5, 6)).toBe(2);
    expect(niceStep(400, 10)).toBe(50);
  });

  it("w całym filmiku wybiera właściwą scenę i robi przejście przez tło", () => {
    const film = [ALL[0], ALL[1]];
    const first = ALL[0].duration;
    expect(sceneAt(film, 0)).toEqual({ index: 0, local: 0 });
    expect(sceneAt(film, first + 0.5)).toEqual({ index: 1, local: 0.5 });
    expect(sceneAt(film, 999).index).toBe(1);
    const mid = renderFrame(film, 2, approxMeasure);
    expect(mid).toEqual(renderScene(ALL[0], 2, approxMeasure));
    const fading = renderFrame(film, first - 0.1, approxMeasure);
    expect(Math.max(...fading.slice(1).map((o) => o.alpha ?? 1))).toBeLessThan(1);
  });
});

describe("długie słowa", () => {
  const wordsShown = (code: string) => {
    const r = parseScene(code);
    if (!r.ok) throw new Error(r.errors.map((e) => e.message).join(" "));
    return renderScene(r.scene, r.scene.duration, approxMeasure).flatMap((o) => (o.op === "text" && o.ref ? o.text.split(" ") : []));
  };

  it("oś czasu z sześcioma datami nie łamie słowa w połowie, tylko zmniejsza litery", () => {
    const events = ["1764 | Stanisław August Poniatowski królem", "1772 | I rozbiór", "1791 | Konstytucja 3 maja", "1793 | II rozbiór", "1794 | Powstanie kościuszkowskie", "1795 | III rozbiór"];
    expect(wordsShown(["rodzaj: oś czasu", "czas: 14", ...events.map((e) => `- ${e}`)].join("\n"))).toContain("kościuszkowskie");
  });

  it("schemat też zostawia całe słowa", () => {
    const items = ["Przedsiębiorczość", "Odpowiedzialność", "Konkurencyjność", "Niezależność finansowa"];
    const shown = wordsShown(["rodzaj: schemat", "czas: 12", ...items.map((e) => `- ${e}`)].join("\n"));
    for (const w of items.flatMap((i) => i.split(" "))) expect(shown).toContain(w);
  });
});

describe("motyw wyglądu w filmiku", () => {
  /** Wszystkie kolory użyte w klatce. */
  const colorsOf = (ops: Op[]) =>
    ops.flatMap((o) => {
      const any = o as { fill?: string; stroke?: string; color?: string; halo?: string };
      return [any.fill, any.stroke, any.color, any.halo].filter((c): c is string => typeof c === "string");
    });
  /** Klatka bez kolorów: sama treść, położenie, rozmiary i przezroczystość. */
  const shape = (ops: Op[]) => ops.map((o) => ({ ...o, fill: undefined, stroke: undefined, color: undefined, halo: undefined }));
  const moments = (s: SceneSpec) => [0, 0.4, s.duration / 2, s.duration - 0.2, s.duration];

  it.each(LOOKS)("$name: scena używa wyłącznie kolorów tego motywu", (theme) => {
    const allowed = new Set(Object.values(theme.colors));
    for (const s of ALL)
      for (const t of moments(s))
        for (const color of colorsOf(renderScene(s, t, approxMeasure, theme.colors))) expect(allowed.has(color)).toBe(true);
  });

  it.each(LOOKS)("$name: zmienia tylko kolory, a treść, układ i czas zostają te same", (theme) => {
    for (const s of ALL)
      for (const t of moments(s))
        expect(shape(renderScene(s, t, approxMeasure, theme.colors))).toEqual(shape(renderScene(s, t, approxMeasure)));
  });

  it("bez podanego motywu rysuje w domyślnym", () => {
    for (const s of ALL) expect(renderScene(s, 1, approxMeasure)).toEqual(renderScene(s, 1, approxMeasure, DEFAULT_THEME.colors));
    expect(renderFrame([], 0, approxMeasure)).toEqual([{ op: "rect", x: 0, y: 0, w: W, h: H, fill: DEFAULT_THEME.colors.bg }]);
  });

  it("cały filmik, razem z przejściem między scenami, jest w kolorach motywu", () => {
    const noc = THEMES.find((t) => t.id === "noc")!.colors;
    const allowed = new Set(Object.values(noc));
    for (const t of [0, 0.1, ALL[0].duration - 0.1, ALL[0].duration + 0.1]) {
      const ops = renderFrame(ALL, t, approxMeasure, { palette: noc });
      expect(ops[0]).toMatchObject({ op: "rect", fill: noc.bg });
      for (const color of colorsOf(ops)) expect(allowed.has(color)).toBe(true);
    }
    expect(renderFrame([], 0, approxMeasure, { palette: noc })).toEqual([{ op: "rect", x: 0, y: 0, w: W, h: H, fill: noc.bg }]);
  });
});
