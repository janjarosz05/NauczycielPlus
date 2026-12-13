import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHEET_STYLE,
  GRID_PT,
  gridRowsFor,
  isSheetStyleId,
  resolveSheetStyle,
  SHEET_STYLE_IDS,
  sheetStyleOf,
  SHEET_STYLES,
  writingLinesFor,
} from "./sheetStyle";

const by = (id: (typeof SHEET_STYLE_IDS)[number]) => sheetStyleOf(id);

describe("style wydruku klasówki", () => {
  it("każdy styl z listy ma komplet danych i rozsądne wymiary", () => {
    expect(SHEET_STYLES.map((s) => s.id)).toEqual([...SHEET_STYLE_IDS]);
    for (const s of SHEET_STYLES) {
      expect(s.hint.length).toBeGreaterThan(20);
      expect(s.fontSize).toBeGreaterThanOrEqual(10);
      expect(s.margin).toBeGreaterThanOrEqual(36);
      // Linia do pisania musi być wyższa od pisma, inaczej nie ma gdzie pisać.
      expect(s.lineGap).toBeGreaterThan(s.fontSize * 1.5);
    }
  });

  it("klasyczny to dotychczasowy arkusz", () => {
    expect(DEFAULT_SHEET_STYLE).toMatchObject({ id: "klasyczny", fontSize: 11, margin: 48, answer: "lines", lineGap: 24, frame: false });
    expect(writingLinesFor("otwarte", DEFAULT_SHEET_STYLE)).toBe(5);
    expect(writingLinesFor("obliczeniowe", DEFAULT_SHEET_STYLE)).toBe(6);
  });

  it("miejsce na pisanie dostają tylko zadania otwarte i obliczeniowe", () => {
    for (const s of SHEET_STYLES)
      for (const type of ["zamkniete", "prawda-falsz", "uzupelnianie"] as const) expect(writingLinesFor(type, s)).toBe(0);
  });

  it("oszczędny zajmuje mniej miejsca, duży druk ma większe pismo i szersze linie", () => {
    const [classic, compact, large] = [by("klasyczny"), by("oszczedny"), by("duzy-druk")];
    expect(compact.fontSize).toBeLessThan(classic.fontSize);
    expect(compact.margin).toBeLessThan(classic.margin);
    expect(writingLinesFor("otwarte", compact) * compact.lineGap).toBeLessThan(writingLinesFor("otwarte", classic) * classic.lineGap);
    expect(large.fontSize).toBeGreaterThanOrEqual(16);
    expect(large.lineGap).toBeGreaterThan(classic.lineGap);
  });

  it("kratka zajmuje tyle miejsca co linie i ma bok 5 mm", () => {
    const grid = by("kratka");
    expect(grid.answer).toBe("grid");
    expect((GRID_PT / 72) * 25.4).toBeCloseTo(5, 2);
    for (const type of ["otwarte", "obliczeniowe"] as const) {
      const asLines = writingLinesFor(type, grid) * grid.lineGap;
      expect(Math.abs(gridRowsFor(type, grid) * GRID_PT - asLines)).toBeLessThan(GRID_PT);
    }
    expect(gridRowsFor("zamkniete", grid)).toBe(0);
  });

  it("tylko jeden styl ma ramki z polem na punkty", () => {
    expect(SHEET_STYLES.filter((s) => s.frame).map((s) => s.id)).toEqual(["ramki"]);
  });
});

describe("wybór stylu wydruku", () => {
  it("nieznana nazwa daje styl klasyczny", () => {
    for (const bad of [undefined, null, "", "gotyk", 3]) expect(sheetStyleOf(bad)).toBe(DEFAULT_SHEET_STYLE);
    expect(isSheetStyleId("duzy-druk")).toBe(true);
    expect(isSheetStyleId("duży druk")).toBe(false);
  });

  it("styl klasówki wygrywa z profilem, a bez niego liczy się profil", () => {
    expect(resolveSheetStyle("kratka", "ramki").id).toBe("kratka");
    expect(resolveSheetStyle(undefined, "ramki").id).toBe("ramki");
    expect(resolveSheetStyle("usuniety", "ramki").id).toBe("ramki");
    expect(resolveSheetStyle(undefined, undefined)).toBe(DEFAULT_SHEET_STYLE);
  });
});
