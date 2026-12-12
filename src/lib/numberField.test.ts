import { describe, expect, it } from "vitest";
import { commitNumberText, formatNumberText, parseNumberText } from "./numberField";

describe("parseNumberText", () => {
  const count = { min: 1, max: 20 };

  it("przepuszcza tylko pełne liczby w zakresie", () => {
    expect(parseNumberText("", count)).toBeNull();
    expect(parseNumberText("-", count)).toBeNull();
    expect(parseNumberText("1,", count)).toBeNull();
    expect(parseNumberText("4", count)).toBe(4);
    expect(parseNumberText(" 4 ", count)).toBe(4);
    expect(parseNumberText("24", count)).toBeNull();
    expect(parseNumberText("0", count)).toBeNull();
    expect(parseNumberText("abc", count)).toBeNull();
  });

  it("przy integer nie przyjmuje ułamków", () => {
    expect(parseNumberText("2,5", { min: 0 })).toBeNull();
    expect(parseNumberText("2.5", { min: 0 })).toBeNull();
  });

  it("bez integer przyjmuje przecinek i kropkę jako separator", () => {
    expect(parseNumberText("0,5", { min: 0, integer: false })).toBe(0.5);
    expect(parseNumberText("0.5", { min: 0, integer: false })).toBe(0.5);
  });
});

describe("commitNumberText", () => {
  const count = { min: 1, max: 20 };

  it("przycina do zakresu", () => {
    expect(commitNumberText("24", count, 6)).toBe(20);
    expect(commitNumberText("0", count, 6)).toBe(1);
    expect(commitNumberText("4", count, 6)).toBe(4);
    expect(commitNumberText(" 4 ", count, 6)).toBe(4);
  });

  it("pusty lub nie-liczbowy tekst daje fallback", () => {
    expect(commitNumberText("", count, 6)).toBe(6);
    expect(commitNumberText("-", count, 6)).toBe(6);
    expect(commitNumberText("abc", count, 6)).toBe(6);
  });

  it("niepełny tekst z przecinkiem zamienia na liczbę", () => {
    expect(commitNumberText("1,", count, 6)).toBe(1);
  });

  it("przy integer zaokrągla ułamek w górę od połowy (2,5 -> 3)", () => {
    expect(commitNumberText("2,5", { min: 0 }, 1)).toBe(3);
    expect(commitNumberText("2,4", { min: 0 }, 1)).toBe(2);
  });

  it("bez integer zostawia ułamek i przycina do min", () => {
    expect(commitNumberText("0,5", { min: 0, integer: false }, 1)).toBe(0.5);
    expect(commitNumberText("-3", { min: 0, integer: false }, 1)).toBe(0);
  });
});

describe("formatNumberText", () => {
  it("pisze ułamki z przecinkiem", () => {
    expect(formatNumberText(0.5)).toBe("0,5");
    expect(formatNumberText(12)).toBe("12");
  });
});
