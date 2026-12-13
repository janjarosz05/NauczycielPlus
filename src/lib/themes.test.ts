import { describe, expect, it } from "vitest";
import {
  CONTRAST_RULES,
  contrast,
  contrastProblems,
  DEFAULT_THEME,
  isThemeId,
  luminance,
  resolveTheme,
  THEME_IDS,
  themeOf,
  THEMES,
  type ThemeColors,
} from "./themes";

describe("motywy wyglądu", () => {
  it("każdy motyw z listy ma komplet danych i własną nazwę", () => {
    expect(THEMES.map((t) => t.id)).toEqual([...THEME_IDS]);
    expect(new Set(THEMES.map((t) => t.name)).size).toBe(THEMES.length);
    for (const t of THEMES) {
      expect(t.hint.length).toBeGreaterThan(20);
      for (const color of Object.values(t.colors)) expect(color).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it.each(THEMES)("$name: każdy tekst i każda linia są czytelne na swoim tle", (t) => {
    expect(contrastProblems(t.colors)).toEqual([]);
  });

  it.each(THEMES)("$name: opis „ciemny” zgadza się z kolorami", (t) => {
    expect(luminance(t.colors.bg) < 0.2).toBe(t.dark);
    expect(luminance(t.colors.paper) < 0.2).toBe(t.dark);
  });

  it("motywy naprawdę się różnią: żadne dwa nie mają tego samego tła, koloru przewodniego i okładki", () => {
    const signature = (c: ThemeColors) => `${c.bg}|${c.accent}|${c.cover}`;
    expect(new Set(THEMES.map((t) => signature(t.colors))).size).toBe(THEMES.length);
  });

  it("domyślny motyw to dotychczasowy wygląd", () => {
    expect(DEFAULT_THEME.id).toBe("szalwia");
    expect(DEFAULT_THEME.colors).toMatchObject({ bg: "#F7F5EF", ink: "#1F2A27", accent: "#2F5D50", paper: "#FFFFFF" });
    expect(DEFAULT_THEME.deco).toBe("stripe");
    expect(DEFAULT_THEME.font).toBe("sans");
  });
});

describe("wybór motywu", () => {
  it("nieznana nazwa daje motyw domyślny", () => {
    expect(themeOf("noc").id).toBe("noc");
    for (const bad of [undefined, null, "", "tecza", 7, {}]) expect(themeOf(bad)).toBe(DEFAULT_THEME);
    expect(isThemeId("kredki")).toBe(true);
    expect(isThemeId("Kredki")).toBe(false);
  });

  it("motyw materiału wygrywa z profilem, a bez niego liczy się profil", () => {
    expect(resolveTheme("tablica", "noc").id).toBe("tablica");
    expect(resolveTheme(undefined, "noc").id).toBe("noc");
    expect(resolveTheme("usuniety-motyw", "noc").id).toBe("noc");
    expect(resolveTheme(undefined, undefined)).toBe(DEFAULT_THEME);
  });
});

describe("kontrola czytelności", () => {
  it("liczy kontrast jak WCAG", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBe(1);
    // Znana para: szary #767676 na białym to dokładnie próg 4,5.
    expect(contrast("#767676", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#777777", "#FFFFFF")).toBeLessThan(4.5);
  });

  it("wyłapuje nieczytelną parę i kolor, którego nie da się odczytać", () => {
    const pale: ThemeColors = { ...DEFAULT_THEME.colors, muted: "#C9C9C9" };
    expect(contrastProblems(pale).join(" ")).toContain("muted na bg");
    const broken: ThemeColors = { ...DEFAULT_THEME.colors, ink: "czarny" };
    expect(contrastProblems(broken).length).toBeGreaterThanOrEqual(5);
  });

  it("reguły obejmują każdy kolor tekstu", () => {
    const checked = new Set(CONTRAST_RULES.map(([fg]) => fg));
    for (const key of ["ink", "muted", "onAccent", "onCover", "onCoverSoft", "captionInk", "accent"] as const)
      expect(checked.has(key)).toBe(true);
  });
});
