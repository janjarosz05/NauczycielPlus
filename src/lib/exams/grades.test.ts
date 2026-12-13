import { describe, expect, it } from "vitest";
import {
  DEFAULT_GRADE_SCALE,
  gradeTable,
  pointRange,
  pointStep,
  reviveScale,
  scaleProblems,
  thresholdText,
} from "./grades";

describe("skala ocen w punktach", () => {
  it("przelicza progi procentowe na przedziały punktów", () => {
    const rows = gradeTable(DEFAULT_GRADE_SCALE, 20);
    expect(rows.map((r) => [r.label, pointRange(r)])).toEqual([
      ["niedostateczny (1)", "0–5"],
      ["dopuszczający (2)", "6–9"],
      ["dostateczny (3)", "10–14"],
      ["dobry (4)", "15–17"],
      ["bardzo dobry (5)", "18–19"],
      ["celujący (6)", "20"],
    ]);
    expect(rows.every((r) => r.reachable)).toBe(true);
  });

  it("ocena należy się dopiero od pełnego progu", () => {
    // 21 pkt: 30% to 6,3 pkt, więc 6 pkt (28,6%) to jeszcze ocena niższa.
    const rows = gradeTable(DEFAULT_GRADE_SCALE, 21);
    expect(pointRange(rows[0])).toBe("0–6");
    expect(pointRange(rows[1])).toBe("7–10");
  });

  it("przedziały się stykają i razem pokrywają wszystkie punkty", () => {
    for (const step of [1, 0.5]) {
      for (let total = 1; total <= 60; total += step) {
        const rows = gradeTable(DEFAULT_GRADE_SCALE, total, step).filter((r) => r.reachable);
        expect(rows[0].min).toBe(0);
        expect(rows.at(-1)?.max).toBe(total);
        rows.slice(1).forEach((r, i) => expect(r.min, `${total} pkt, co ${step}`).toBeCloseTo(rows[i].max + step, 9));
      }
    }
  });

  it("z połówkami punktów liczy przedziały co pół punktu", () => {
    expect(pointStep([1, 2, 3])).toBe(1);
    expect(pointStep([1, 2.5])).toBe(0.5);
    const rows = gradeTable(DEFAULT_GRADE_SCALE, 10.5, 0.5);
    expect(pointRange(rows[0])).toBe("0–3");
    expect(pointRange(rows[1])).toBe("3,5–5");
    expect(pointRange(rows[5])).toBe("10,5");
  });

  it("mówi wprost, gdy oceny nie da się dostać przy tak małej liczbie punktów", () => {
    const rows = gradeTable(DEFAULT_GRADE_SCALE, 3);
    expect(rows.map((r) => pointRange(r))).toEqual(["0", "1", "2", "—", "—", "3"]);
    expect(rows.filter((r) => !r.reachable).map((r) => r.label)).toEqual(["dobry (4)", "bardzo dobry (5)"]);
  });

  it("bez punktów nie ma skali", () => {
    expect(gradeTable(DEFAULT_GRADE_SCALE, 0)).toEqual([]);
  });

  it("opisuje progi słowami", () => {
    const rows = gradeTable(DEFAULT_GRADE_SCALE, 20);
    expect(rows.map((_, i) => thresholdText(rows, i))).toEqual([
      "poniżej 30%",
      "od 30%",
      "od 50%",
      "od 75%",
      "od 90%",
      "od 100%",
    ]);
  });
});

describe("skala ustawiana przez nauczyciela", () => {
  it("domyślna skala jest poprawna", () => {
    expect(scaleProblems(DEFAULT_GRADE_SCALE)).toEqual([]);
  });

  it("zgłasza progi nie po kolei, brak nazwy i próg spoza 0–100", () => {
    expect(scaleProblems([{ label: "nzal.", from: 0 }])).toEqual(["Skala potrzebuje co najmniej dwóch ocen."]);
    expect(
      scaleProblems([
        { label: "2", from: 0 },
        { label: "3", from: 60 },
        { label: "4", from: 60 },
      ]),
    ).toEqual(["Próg oceny „4” musi być wyższy niż próg poprzedniej oceny (60%)."]);
    expect(
      scaleProblems([
        { label: "2", from: 10 },
        { label: " ", from: 120 },
      ]),
    ).toEqual(["Najniższa ocena („2”) musi zaczynać się od 0%.", "Ocena nr 2 nie ma nazwy.", "Próg oceny nr 2 musi być od 0 do 100%."]);
  });

  it("własna skala, np. zaliczenie, działa tak samo", () => {
    const scale = [
      { label: "nzal.", from: 0 },
      { label: "zal.", from: 60 },
    ];
    expect(scaleProblems(scale)).toEqual([]);
    expect(gradeTable(scale, 15).map(pointRange)).toEqual(["0–8", "9–15"]);
  });

  it("zepsute zapisane dane zastępuje skalą domyślną", () => {
    expect(reviveScale(undefined)).toBe(DEFAULT_GRADE_SCALE);
    expect(reviveScale([{ label: "x" }])).toBe(DEFAULT_GRADE_SCALE);
    expect(reviveScale([{ label: "a", from: 50 }, { label: "b", from: 10 }])).toBe(DEFAULT_GRADE_SCALE);
    const own = [{ label: "nzal.", from: 0 }, { label: "zal.", from: 51 }];
    expect(reviveScale(own)).toEqual(own);
  });
});
