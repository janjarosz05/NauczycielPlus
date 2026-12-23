import { describe, expect, it } from "vitest";
import { hexToHsl, hslToHex } from "./color";

describe("kolor na trzech suwakach", () => {
  it("zamienia znane kolory w obie strony", () => {
    const pairs: [string, { h: number; s: number; l: number }][] = [
      ["#FF0000", { h: 0, s: 100, l: 50 }],
      ["#00FF00", { h: 120, s: 100, l: 50 }],
      ["#0000FF", { h: 240, s: 100, l: 50 }],
      ["#FFFFFF", { h: 0, s: 0, l: 100 }],
      ["#000000", { h: 0, s: 0, l: 0 }],
    ];
    for (const [hex, hsl] of pairs) {
      expect(hexToHsl(hex)).toEqual(hsl);
      expect(hslToHex(hsl)).toBe(hex);
    }
  });

  it("po zamianie tam i z powrotem kolor różni się najwyżej o zaokrąglenie", () => {
    for (const hex of ["#2D54A0", "#F2C94C", "#7A0019", "#14213D", "#8FE0C4", "#C71585"]) {
      const back = hslToHex(hexToHsl(hex));
      for (const i of [1, 3, 5]) expect(Math.abs(parseInt(back.slice(i, i + 2), 16) - parseInt(hex.slice(i, i + 2), 16))).toBeLessThanOrEqual(4);
    }
  });

  it("odcień nigdy nie wychodzi poza koło", () => {
    expect(hexToHsl("#FF0001").h).toBeLessThan(360);
    expect(hslToHex({ h: 360, s: 100, l: 50 })).toBe("#FF0000");
  });
});
