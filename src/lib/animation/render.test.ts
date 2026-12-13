import { describe, expect, it } from "vitest";
import { parseScene } from "./code";
import { approxMeasure, fit, formatNumber, H, niceStep, renderFrame, renderScene, sceneAt, W, wrap, type Op } from "./render";
import type { SceneSpec } from "./scene";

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
