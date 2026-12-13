import { describe, expect, it } from "vitest";
import { angleText, defaultXRange, degStep, piStep, piText, xAxisMode } from "./angles";
import { formatNumber } from "./render";

describe("kąty na osi x", () => {
  it("rozpoznaje, jak podpisać oś: π przy trygonometrii, stopnie przy x°, liczby w pozostałych", () => {
    expect(xAxisMode("sin(x)")).toBe("pi");
    expect(xAxisMode("2cos(2x + 1) - 1")).toBe("pi");
    expect(xAxisMode("tg(x)")).toBe("pi");
    expect(xAxisMode("sin(x°)")).toBe("deg");
    expect(xAxisMode("cos(2x °)")).toBe("deg");
    expect(xAxisMode("x^2 - 4")).toBe("num");
    // sin(30°) to tylko liczba: wykres 0,5·x to zwykła prosta.
    expect(xAxisMode("sin(30°) * x")).toBe("num");
  });

  it("pisze wielokrotności π jak w zeszycie", () => {
    expect(piText(Math.PI / 2)).toBe("π/2");
    expect(piText(Math.PI)).toBe("π");
    expect(piText((3 * Math.PI) / 2)).toBe("3π/2");
    expect(piText(2 * Math.PI)).toBe("2π");
    expect(piText(Math.PI / 4)).toBe("π/4");
    expect(piText(-Math.PI)).toBe("−π");
    expect(piText(-2 * Math.PI, "-")).toBe("-2π");
    expect(piText(0)).toBe("0");
    // Przybliżenie to nie π: 1,571 zostaje liczbą.
    expect(piText(1.571)).toBeNull();
    expect(piText(1)).toBeNull();
  });

  it("dobiera krok podziałki tak, żeby podpisów było kilka", () => {
    expect(piStep(Math.PI)).toBe(Math.PI / 4);
    expect(piStep(2 * Math.PI)).toBe(Math.PI / 2);
    expect(piStep(4 * Math.PI)).toBe(Math.PI / 2);
    expect(piStep(6 * Math.PI)).toBe(Math.PI);
    expect(piStep(20 * Math.PI)).toBe(2 * Math.PI);
    expect(degStep(90)).toBe(15);
    expect(degStep(360)).toBe(90);
    expect(degStep(720)).toBe(180);
    expect(degStep(100_000)).toBeNull();
  });

  it("bez zakresu x daje sinusowi dwa okresy, a stopniom pełny obrót", () => {
    expect(defaultXRange("sin(x)")).toEqual([-2 * Math.PI, 2 * Math.PI]);
    expect(defaultXRange("sin(x°)")).toEqual([0, 360]);
    expect(defaultXRange("2x + 1")).toEqual([-5, 5]);
  });

  it("podpisuje wartości według rodzaju osi", () => {
    expect(angleText(Math.PI / 2, "pi", formatNumber)).toBe("π/2");
    expect(angleText(1.25, "pi", formatNumber)).toBe("1,25");
    expect(angleText(90, "deg", formatNumber)).toBe("90°");
    expect(angleText(-1.5, "num", formatNumber)).toBe("−1,5");
  });
});
