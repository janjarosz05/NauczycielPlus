import { describe, expect, it } from "vitest";
import {
  BASE_KEYS,
  baseOf,
  CONTRAST_RULES,
  contrast,
  contrastProblems,
  DEFAULT_THEME,
  deriveColors,
  isThemeId,
  luminance,
  MAX_OWN_THEMES,
  newOwnTheme,
  ownThemeProblems,
  ownToTheme,
  proposeFix,
  resolveTheme,
  reviveOwnThemes,
  THEME_IDS,
  themeOf,
  THEMES,
  type BaseColors,
  type OwnTheme,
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

/** Powtarzalne „losowe” kolory, żeby test sprawdzał setki przypadków, a wynik był za każdym razem ten sam. */
function seededColors(seed: number) {
  let x = seed;
  const next = () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
  return () =>
    `#${[0, 0, 0]
      .map(() => Math.floor(next() * 256).toString(16).padStart(2, "0"))
      .join("")}`.toUpperCase();
}

const own = (base: Partial<BaseColors>, extra: Partial<OwnTheme> = {}): OwnTheme => ({
  ...newOwnTheme("test", DEFAULT_THEME, "Szkoła"),
  ...extra,
  base: { ...baseOf(DEFAULT_THEME), ...base },
});

describe("własny motyw nauczyciela", () => {
  it.each(THEMES)("z kolorów motywu $name wychodzi czytelny motyw bez poprawek", (t) => {
    const base = baseOf(t);
    expect(ownThemeProblems(base)).toEqual([]);
    expect(contrastProblems(deriveColors(base))).toEqual([]);
    expect(proposeFix(base)).toBeNull();
  });

  it("pięć kolorów nauczyciela zostaje dokładnie takich, jakie wybrał", () => {
    const base: BaseColors = { bg: "#FFFFFF", ink: "#1B1B3A", accent: "#003B8E", highlight: "#F2B705", cover: "#003B8E" };
    const c = deriveColors(base);
    expect(c).toMatchObject({ bg: base.bg, paper: base.bg, ink: base.ink, accent: base.accent, highlight: base.highlight, cover: base.cover });
    expect(contrastProblems(c)).toEqual([]);
  });

  it("ciemne tło dostaje ciemne karty i jasne napisy, jasne tło odwrotnie", () => {
    const night = deriveColors({ bg: "#101820", ink: "#F5F5F5", accent: "#FFD166", highlight: "#06D6A0", cover: "#000000" });
    expect(luminance(night.surface)).toBeLessThan(0.2);
    expect(luminance(night.onAccent)).toBeLessThan(0.2); // jasny kolor przewodni, więc ciemny napis na nim
    expect(contrastProblems(night)).toEqual([]);
    const day = deriveColors({ bg: "#FFFDF5", ink: "#222222", accent: "#7A1F5C", highlight: "#F29E4C", cover: "#7A1F5C" });
    expect(luminance(day.surface)).toBeGreaterThan(0.8);
    expect(day.onAccent).toBe("#FFFFFF");
    expect(contrastProblems(day)).toEqual([]);
  });

  it("nazywa problem po ludzku i wskazuje kolor, który go powoduje", () => {
    const gold = ownThemeProblems({ ...baseOf(DEFAULT_THEME), accent: "#F2C94C" });
    expect(gold.map((p) => p.key)).toEqual(["accent"]);
    expect(gold[0].text).toContain("Kolor przewodni ginie na tle");
    expect(gold[0].text).toMatch(/kontrast 1,\d : 1, a potrzeba co najmniej 4,5 : 1/);

    const grey = ownThemeProblems({ ...baseOf(DEFAULT_THEME), ink: "#8A8A8A" });
    expect(grey.map((p) => p.key)).toEqual(["ink"]);
    expect(grey[0].text).toContain("Tekst jest za słabo widoczny na tle");

    const orange = ownThemeProblems({ ...baseOf(DEFAULT_THEME), cover: "#E07A1F" });
    expect(orange.map((p) => p.key)).toEqual(["cover"]);
    expect(orange[0].text).toContain("slajdzie tytułowym");
  });

  it("propozycja poprawki zmienia tylko jasność winnego koloru, a odcień zostaje", () => {
    const base = { ...baseOf(DEFAULT_THEME), accent: "#F2C94C" };
    const fixed = proposeFix(base)!;
    expect(fixed).not.toBeNull();
    expect(ownThemeProblems(fixed)).toEqual([]);
    for (const k of BASE_KEYS) if (k !== "accent") expect(fixed[k]).toBe(base[k]);
    // Ciemniejsze złoto, nie inny kolor: czerwony wciąż przeważa nad niebieskim.
    const [r, , b] = [1, 3, 5].map((i) => parseInt(fixed.accent.slice(i, i + 2), 16));
    expect(luminance(fixed.accent)).toBeLessThan(luminance(base.accent));
    expect(r).toBeGreaterThan(b);
    // Najmniejsza zmiana: odrobinę jaśniejszy kolor znowu byłby za słaby.
    expect(contrast(fixed.accent, fixed.bg)).toBeLessThan(5.2);
  });

  it("gdy nawet czarny tekst nie wystarcza, propozycja rozjaśnia też tło", () => {
    const base: BaseColors = { bg: "#6E6E6E", ink: "#202020", accent: "#1F3A6E", highlight: "#E9B44C", cover: "#14213D" };
    const fixed = proposeFix(base)!;
    expect(ownThemeProblems(fixed)).toEqual([]);
    expect(luminance(fixed.bg)).toBeGreaterThan(luminance(base.bg));
  });

  it("dla setek przypadkowych zestawów kolorów propozycja zawsze daje czytelny motyw", () => {
    const color = seededColors(2026);
    let broken = 0;
    for (let i = 0; i < 400; i++) {
      const base = Object.fromEntries(BASE_KEYS.map((k) => [k, color()])) as BaseColors;
      if (ownThemeProblems(base).length) broken += 1;
      const fixed = proposeFix(base) ?? base;
      expect(ownThemeProblems(fixed), JSON.stringify(base)).toEqual([]);
      expect(contrastProblems(deriveColors(fixed)), JSON.stringify(base)).toEqual([]);
      expect(fixed.highlight).toBe(base.highlight);
    }
    // Przypadkowe kolory zwykle się gryzą, więc test naprawdę sprawdza poprawki.
    expect(broken).toBeGreaterThan(300);
  });

  it("własny motyw działa jak gotowy: ma swoje kolory, krój i ozdobę", () => {
    const o = own({ accent: "#003B8E", cover: "#003B8E" }, { font: "serif", deco: "band" });
    const t = ownToTheme(o);
    expect(t).toMatchObject({ id: "wlasny-test", name: "Szkoła", font: "serif", deco: "band", own: true, dark: false });
    expect(t.colors.accent).toBe("#003B8E");
  });
});

describe("wybór motywu z własnymi", () => {
  const o = ownToTheme(own({ accent: "#003B8E" }));

  it("własny motyw da się wybrać przy materiale i w profilu", () => {
    expect(resolveTheme(o.id, "noc", [o])).toBe(o);
    expect(resolveTheme(undefined, o.id, [o])).toBe(o);
    expect(themeOf(o.id, [o])).toBe(o);
  });

  it("usunięty własny motyw: materiał dostaje motyw z profilu, a profil domyślny", () => {
    expect(resolveTheme(o.id, "noc", []).id).toBe("noc");
    expect(resolveTheme(o.id, o.id, [])).toBe(DEFAULT_THEME);
  });

  it("własny motyw nie podszyje się pod gotowy", () => {
    const fake = ownToTheme({ ...own({}), id: "noc" });
    expect(resolveTheme("noc", undefined, [fake]).name).toBe("Noc");
  });
});

describe("odczyt zapisanych własnych motywów", () => {
  it("zostawia poprawne wpisy, ujednolica kolory i uzupełnia braki", () => {
    const list = reviveOwnThemes([
      { id: "wlasny-a", name: "  Szkoła  ", base: { bg: "#fff", ink: "222222", accent: "#003b8e", highlight: "#F2B705", cover: "#003B8E" }, font: "serif", deco: "side" },
      { id: "wlasny-b", base: { bg: "#FFFFFF", ink: "#000000", accent: "#0000AA", highlight: "#FF0000", cover: "#000000" }, font: "comic", deco: "?" },
    ]);
    expect(list).toHaveLength(2);
    expect(list[0]).toEqual({
      id: "wlasny-a",
      name: "Szkoła",
      base: { bg: "#FFFFFF", ink: "#222222", accent: "#003B8E", highlight: "#F2B705", cover: "#003B8E" },
      font: "serif",
      deco: "side",
    });
    expect(list[1]).toMatchObject({ name: "Mój motyw", font: "sans", deco: "stripe" });
  });

  it("pomija wpisy bez kolorów, z cudzym albo powtórzonym id i nie-tablice", () => {
    const ok = { id: "wlasny-a", name: "A", base: baseOf(DEFAULT_THEME), font: "sans", deco: "stripe" };
    expect(reviveOwnThemes(undefined)).toEqual([]);
    expect(reviveOwnThemes({ 0: ok })).toEqual([]);
    expect(
      reviveOwnThemes([
        ok,
        { ...ok },
        { ...ok, id: "noc" },
        { ...ok, id: "wlasny-c", base: { ...baseOf(DEFAULT_THEME), ink: "czarny" } },
        { ...ok, id: "wlasny-d", base: null },
        null,
        "wlasny-e",
      ]).map((t) => t.id),
    ).toEqual(["wlasny-a"]);
  });

  it(`trzyma najwyżej ${MAX_OWN_THEMES} motywów`, () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `wlasny-${i}`, name: `M${i}`, base: baseOf(DEFAULT_THEME) }));
    expect(reviveOwnThemes(many)).toHaveLength(MAX_OWN_THEMES);
  });
});
