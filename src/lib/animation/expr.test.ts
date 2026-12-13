import { describe, expect, it } from "vitest";
import { parseExpr, prettyFormula } from "./expr";

const at = (src: string, x: number) => {
  const r = parseExpr(src);
  if (!r.ok) throw new Error(r.error);
  return r.fn(x);
};

describe("wzory funkcji", () => {
  it("liczy wzory zapisane tak, jak pisze nauczyciel", () => {
    expect(at("2x + 1", 2)).toBe(5);
    expect(at("y = x^2 - 4", 3)).toBe(5);
    expect(at("f(x) = 3(x + 1)", 1)).toBe(6);
    expect(at("0,5x", 4)).toBe(2);
    expect(at("x² − 2x − 3", -1)).toBe(0);
    expect(at("-x^2", 3)).toBe(-9);
    expect(at("2^-x", 1)).toBe(0.5);
    expect(at("6 : 2 · x", 1)).toBe(3);
    expect(at("|x - 2|", 0)).toBe(2);
    expect(at("2|x|", -3)).toBe(6);
    expect(at("√x + 1", 9)).toBe(4);
    expect(at("sqrt(x + 7)", 9)).toBe(4);
    expect(at("sin(pi/2)", 0)).toBeCloseTo(1);
    expect(at("tg(x)", 0)).toBe(0);
    expect(at("(x + 1)(x - 1)", 3)).toBe(8);
    expect(at("e^x", 0)).toBe(1);
  });

  it("liczy kąty w stopniach, gdy stoi znak °, a bez niego w radianach", () => {
    expect(at("sin(30°)", 0)).toBeCloseTo(0.5, 12);
    expect(at("cos(60°)", 0)).toBeCloseTo(0.5, 12);
    expect(at("tg(45°)", 0)).toBeCloseTo(1, 12);
    expect(at("sin(30º)", 0)).toBeCloseTo(0.5, 12);
    expect(at("sin(x°)", 90)).toBeCloseTo(1, 12);
    expect(at("2sin(x°) + 1", 270)).toBeCloseTo(-1, 12);
    expect(at("30°", 0)).toBeCloseTo(Math.PI / 6, 12);
    // Bez stopni to radiany, jak na kalkulatorze w trybie RAD: sin(30) ≈ −0,988.
    expect(at("sin(30)", 0)).toBeCloseTo(Math.sin(30), 12);
    expect(parseExpr("sin(30°°)").ok).toBe(false);
    expect(parseExpr("°30").ok).toBe(false);
  });

  it("zwraca zrozumiały błąd zamiast liczyć coś innego", () => {
    const err = (src: string) => {
      const r = parseExpr(src);
      return r.ok ? "" : r.error;
    };
    expect(err("")).toMatch(/pusty/);
    expect(err("2x +")).toMatch(/urywa się/);
    expect(err("(x + 1")).toMatch(/nawiasu/);
    expect(err("x + y")).toMatch(/Nie znam nazwy „y”/);
    expect(err("sin x")).toMatch(/Po „sin” dodaj nawias/);
    expect(err("2x)")).toMatch(/Niepotrzebny znak/);
    expect(err("alert(1)")).toMatch(/Nie znam nazwy/);
    expect(err("x; 1")).toMatch(/Nie znam znaku/);
  });

  it("ładnie zapisuje wzór na ekranie", () => {
    expect(prettyFormula("y = 2x^2 - 1")).toBe("2x² − 1");
    expect(prettyFormula("sqrt(x) * pi")).toBe("√(x)·π");
  });
});
