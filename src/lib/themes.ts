/**
 * Motywy wyglądu prezentacji i filmików: kolory, krój pisma i ozdoba slajdu.
 *
 * Motyw to tylko wygląd. Nie zmienia treści, układu ani czasu scen, więc strażnik prawdy
 * i kontrola miejsca na tekst działają tak samo w każdym motywie.
 * Wybiera go nauczyciel: domyślny w profilu, inny przy konkretnej prezentacji albo filmiku.
 * Oprócz gotowej listy nauczyciel może ułożyć własny motyw z pięciu kolorów (zob. „Własne motywy” niżej).
 */
import { BLACK, WHITE, contrast, isHexColor, luminance, mix, normalizeHex, nudge } from "./color";

export { contrast, luminance } from "./color";

export const THEME_IDS = ["szalwia", "tablica", "atrament", "kredki", "noc", "kontrast", "lawenda"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Kolory motywu. Każdy ma jedną rolę, żeby dało się sprawdzić czytelność par „tekst na tle”. */
export interface ThemeColors {
  /** Tło sceny filmiku. */
  bg: string;
  /** Tło slajdu z treścią. */
  paper: string;
  /** Tło kart i ramek leżących na tle (odpowiedzi w pytaniu, pola schematu, etykiety punktów). */
  surface: string;
  /** Zwykły tekst. */
  ink: string;
  /** Tekst drugoplanowy: podpisy osi, notatki, stopka slajdu. */
  muted: string;
  /** Siatka wykresu i cienkie obramowania. */
  grid: string;
  /** Kolor przewodni: linia wykresu, strzałki, numery kroków, pasek slajdu. */
  accent: string;
  /** Tekst na kolorze przewodnim i na kolorze „dobrze”. */
  onAccent: string;
  /** Jasne tło wyróżnionego wiersza. */
  accentSoft: string;
  /** Drugi kolor: podkreślenia, punkty na wykresie, odliczanie. */
  highlight: string;
  /** Poprawna odpowiedź. */
  good: string;
  goodSoft: string;
  /** Tło planszy tytułowej filmiku i slajdu tytułowego. */
  cover: string;
  onCover: string;
  onCoverSoft: string;
  /** Tło i tekst napisu na dole sceny. */
  caption: string;
  captionInk: string;
}

/** Krój pisma slajdów. Filmiki mają jeden krój we wszystkich motywach (zob. opis w paint.ts). */
export type ThemeFont = "sans" | "serif" | "friendly";

/** Ozdoba slajdu z treścią: cienki pasek u góry, tytuł w kolorowej belce albo pionowy pasek z lewej. */
export type SlideDeco = "stripe" | "band" | "side";

export interface Theme {
  /** Gotowe motywy mają nazwę z THEME_IDS, własne zaczynają się od „wlasny-”. */
  id: string;
  name: string;
  /** Jedno zdanie dla nauczyciela: jak to wygląda i kiedy się przydaje. */
  hint: string;
  dark: boolean;
  colors: ThemeColors;
  font: ThemeFont;
  deco: SlideDeco;
  /** Motyw ułożony przez nauczyciela w profilu, a nie z gotowej listy. */
  own?: boolean;
}

export const THEMES: readonly Theme[] = [
  {
    id: "szalwia",
    name: "Szałwia",
    hint: "Spokojna zieleń na jasnym tle. Tak wyglądały materiały do tej pory.",
    dark: false,
    font: "sans",
    deco: "stripe",
    colors: {
      bg: "#F7F5EF",
      paper: "#FFFFFF",
      surface: "#FFFFFF",
      ink: "#1F2A27",
      muted: "#5F6B66",
      grid: "#E2DED3",
      accent: "#2F5D50",
      onAccent: "#FFFFFF",
      accentSoft: "#DCE8E3",
      highlight: "#E9B44C",
      good: "#2E7D4F",
      goodSoft: "#DDF0E4",
      cover: "#2F5D50",
      onCover: "#FFFFFF",
      onCoverSoft: "#DCE8E3",
      caption: "#1F2A27",
      captionInk: "#FFFFFF",
    },
  },
  {
    id: "tablica",
    name: "Tablica",
    hint: "Ciemna zieleń szkolnej tablicy i kolory kredy. Dobrze wygląda na ekranie w jasnej sali.",
    dark: true,
    font: "sans",
    deco: "stripe",
    colors: {
      bg: "#1E3A32",
      paper: "#1E3A32",
      surface: "#284A40",
      ink: "#F4F1E6",
      muted: "#B9C7BF",
      grid: "#3A5F53",
      accent: "#F2CF63",
      onAccent: "#1E2B26",
      accentSoft: "#2F5548",
      highlight: "#FF9F80",
      good: "#8EE0A8",
      goodSoft: "#2B5A45",
      cover: "#173029",
      onCover: "#F4F1E6",
      onCoverSoft: "#B9C7BF",
      caption: "#0F211C",
      captionInk: "#FFFFFF",
    },
  },
  {
    id: "atrament",
    name: "Atrament",
    hint: "Granat na białym tle i klasyczny krój pisma. Poważny, dobry dla starszych klas i do druku.",
    dark: false,
    font: "serif",
    deco: "side",
    colors: {
      bg: "#FFFFFF",
      paper: "#FFFFFF",
      surface: "#FFFFFF",
      ink: "#14213D",
      muted: "#56607A",
      grid: "#D9DEE8",
      accent: "#1F3A6E",
      onAccent: "#FFFFFF",
      accentSoft: "#E3E9F5",
      highlight: "#C9962B",
      good: "#1F7A4D",
      goodSoft: "#DDF0E4",
      cover: "#14213D",
      onCover: "#FFFFFF",
      onCoverSoft: "#C9D3E8",
      caption: "#14213D",
      captionInk: "#FFFFFF",
    },
  },
  {
    id: "kredki",
    name: "Kredki",
    hint: "Ciepłe tło, pomarańcz i turkus. Żywy, dla młodszych klas.",
    dark: false,
    font: "friendly",
    deco: "band",
    colors: {
      bg: "#FFF8EC",
      paper: "#FFF8EC",
      surface: "#FFFFFF",
      ink: "#2B2118",
      muted: "#6E5F52",
      grid: "#F0E2CC",
      accent: "#C2410C",
      onAccent: "#FFFFFF",
      accentSoft: "#FFE3CC",
      highlight: "#0E9AA7",
      good: "#2E7D4F",
      goodSoft: "#DDF0E4",
      cover: "#0F4C5C",
      onCover: "#FFFFFF",
      onCoverSoft: "#FFE3CC",
      caption: "#2B2118",
      captionInk: "#FFFFFF",
    },
  },
  {
    id: "noc",
    name: "Noc",
    hint: "Ciemne tło i jasny tekst. Nie razi na projektorze w zaciemnionej sali.",
    dark: true,
    font: "sans",
    deco: "side",
    colors: {
      bg: "#151A22",
      paper: "#151A22",
      surface: "#1F2733",
      ink: "#EEF1F6",
      muted: "#A7B0BF",
      grid: "#2F3A4B",
      accent: "#7FB2FF",
      onAccent: "#0E1420",
      accentSoft: "#233247",
      highlight: "#FFC857",
      good: "#6FD59A",
      goodSoft: "#1E4032",
      cover: "#0E131A",
      onCover: "#FFFFFF",
      onCoverSoft: "#A7B0BF",
      caption: "#000000",
      captionInk: "#FFFFFF",
    },
  },
  {
    id: "kontrast",
    name: "Kontrast",
    hint: "Czarny tekst na białym tle i mocne kolory. Najczytelniejszy, także dla słabiej widzących.",
    dark: false,
    font: "sans",
    deco: "band",
    colors: {
      bg: "#FFFFFF",
      paper: "#FFFFFF",
      surface: "#FFFFFF",
      ink: "#000000",
      muted: "#3D3D3D",
      grid: "#BDBDBD",
      accent: "#0B3D91",
      onAccent: "#FFFFFF",
      accentSoft: "#FFF3B0",
      highlight: "#D94F00",
      good: "#0B6B2F",
      goodSoft: "#D7F2DF",
      cover: "#000000",
      onCover: "#FFFFFF",
      onCoverSoft: "#FFE066",
      caption: "#000000",
      captionInk: "#FFFFFF",
    },
  },
  {
    id: "lawenda",
    name: "Lawenda",
    hint: "Fiolet z różowym akcentem na jasnym tle. Łagodny i trochę mniej szkolny.",
    dark: false,
    font: "friendly",
    deco: "stripe",
    colors: {
      bg: "#F7F4FB",
      paper: "#FFFFFF",
      surface: "#FFFFFF",
      ink: "#241B33",
      muted: "#645A75",
      grid: "#E4DCF0",
      accent: "#5B3E8A",
      onAccent: "#FFFFFF",
      accentSoft: "#E9E0F5",
      highlight: "#E0709B",
      good: "#2E7D4F",
      goodSoft: "#DDF0E4",
      cover: "#5B3E8A",
      onCover: "#FFFFFF",
      onCoverSoft: "#E9E0F5",
      caption: "#241B33",
      captionInk: "#FFFFFF",
    },
  },
];

export const DEFAULT_THEME_ID: ThemeId = "szalwia";
export const DEFAULT_THEME = THEMES[0];

export const isThemeId = (v: unknown): v is ThemeId => typeof v === "string" && (THEME_IDS as readonly string[]).includes(v);

/** Motyw o danej nazwie wśród gotowych i własnych motywów nauczyciela, albo nic. */
export function findTheme(id: unknown, own: readonly Theme[] = []): Theme | undefined {
  return THEMES.find((t) => t.id === id) ?? own.find((t) => t.id === id);
}

/**
 * Motyw o danej nazwie. Nieznana albo pusta nazwa (stare zapisy, uszkodzony plik,
 * usunięty własny motyw) daje motyw domyślny.
 */
export function themeOf(id: unknown, own: readonly Theme[] = []): Theme {
  return findTheme(id, own) ?? DEFAULT_THEME;
}

/** Motyw materiału: wybrany przy nim, a gdy nauczyciel nic nie wybrał (albo usunął ten motyw), domyślny z profilu. */
export function resolveTheme(mine: unknown, fromProfile?: unknown, own: readonly Theme[] = []): Theme {
  return findTheme(mine, own) ?? themeOf(fromProfile, own);
}

/** Kroje pisma w pliku PPTX. Wszystkie trzy są w Windows i macOS, więc plik wygląda tak samo u każdego. */
export const PPTX_FONT: Record<ThemeFont, string> = { sans: "Calibri", serif: "Georgia", friendly: "Trebuchet MS" };

/** Te same kroje w podglądzie slajdu w przeglądarce. */
export const CSS_FONT: Record<ThemeFont, string> = {
  sans: 'Calibri, Carlito, "Segoe UI", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", "DejaVu Serif", serif',
  friendly: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
};

// ---------- Czytelność ----------

type ColorKey = keyof ThemeColors;

/**
 * Pary „tekst albo kształt na tle”, które naprawdę występują na slajdach i w scenach,
 * z najmniejszym kontrastem, jaki uznajemy za czytelny (4,5 zwykły tekst, 3 duży tekst i grafika, 7 tekst główny).
 */
export const CONTRAST_RULES: readonly (readonly [ColorKey, ColorKey, number])[] = [
  ["ink", "bg", 7],
  ["ink", "paper", 7],
  ["ink", "surface", 7],
  ["ink", "accentSoft", 4.5],
  ["ink", "goodSoft", 4.5],
  ["muted", "bg", 4.5],
  ["muted", "paper", 4.5],
  // Notatka przy wyróżnionym kroku: kursywa co najmniej 20 px w kadrze 1280 px.
  ["muted", "accentSoft", 4],
  ["onAccent", "accent", 4.5],
  ["onAccent", "good", 4.5],
  ["onCover", "cover", 7],
  ["onCoverSoft", "cover", 4.5],
  ["captionInk", "caption", 7],
  ["accent", "bg", 4.5],
  ["accent", "paper", 4.5],
  ["accent", "surface", 3],
  ["good", "goodSoft", 3],
];

/** Pary kolorów motywu, które są za mało czytelne. Pusta lista: motyw przechodzi. */
export function contrastProblems(c: ThemeColors): string[] {
  return CONTRAST_RULES.filter(([fg, bg, min]) => !(contrast(c[fg], c[bg]) >= min)).map(
    ([fg, bg, min]) => `${fg} na ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)} (potrzeba ${min})`,
  );
}

// ---------- Własne motywy ----------

/**
 * Kolory, które wybiera nauczyciel. Pozostałe role (tła kart, podpisy, kolor „dobrze”, napisy na kolorach)
 * wylicza deriveColors tak, żeby każda para „tekst na tle” z CONTRAST_RULES była czytelna, o ile się da.
 */
export const BASE_KEYS = ["bg", "ink", "accent", "highlight", "cover"] as const;
export type BaseKey = (typeof BASE_KEYS)[number];
export type BaseColors = Record<BaseKey, string>;

export const BASE_LABELS: Record<BaseKey, { label: string; hint: string }> = {
  bg: { label: "Tło", hint: "Tło slajdów z treścią i scen filmiku." },
  ink: { label: "Tekst", hint: "Zwykły tekst na tle." },
  accent: { label: "Kolor przewodni", hint: "Tytuły, numery kroków, linia wykresu, pasek slajdu." },
  highlight: { label: "Drugi kolor", hint: "Podkreślenia, punkty na wykresie, odliczanie. Nie niesie tekstu." },
  cover: { label: "Slajd tytułowy", hint: "Tło slajdu tytułowego i planszy na początku filmiku." },
};

export const THEME_FONTS: readonly ThemeFont[] = ["sans", "serif", "friendly"];
export const FONT_LABELS: Record<ThemeFont, string> = {
  sans: "Prosty (Calibri)",
  serif: "Klasyczny (Georgia)",
  friendly: "Przyjazny (Trebuchet MS)",
};

export const SLIDE_DECOS: readonly SlideDeco[] = ["stripe", "band", "side"];
export const DECO_LABELS: Record<SlideDeco, string> = {
  stripe: "Pasek u góry",
  band: "Tytuł w kolorowej belce",
  side: "Pasek z lewej",
};

export const OWN_THEME_PREFIX = "wlasny-";
export const MAX_OWN_THEMES = 12;
export const MAX_THEME_NAME = 40;

/** Motyw ułożony przez nauczyciela. Zapisany w profilu, więc trafia też do kopii zapasowej. */
export interface OwnTheme {
  id: string;
  name: string;
  base: BaseColors;
  font: ThemeFont;
  deco: SlideDeco;
}

/** Kolory nauczyciela wzięte z gotowego motywu: punkt wyjścia do własnego. */
export function baseOf(t: Theme): BaseColors {
  const c = t.colors;
  return { bg: c.paper, ink: c.ink, accent: c.accent, highlight: c.highlight, cover: c.cover };
}

/** Kolory od `from` do `to` w równych krokach: od najbardziej pożądanego do najbezpieczniejszego. */
const ramp = (from: string, to: string, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));

/** Kolor, a po nim na przemian coraz ciemniejsze i coraz jaśniejsze jego wersje. */
function around(center: string, n = 12): string[] {
  const out = [center];
  for (let i = 1; i <= n; i++) out.push(mix(center, BLACK, i / n), mix(center, WHITE, i / n));
  return out;
}

const enough = (a: string, b: string, min: number) => contrast(a, b) >= min;

/** Zieleń poprawnej odpowiedzi pod jasnym napisem i pod ciemnym. */
const GREEN_UNDER_LIGHT = "#2E7D4F";
const GREEN_UNDER_DARK = "#8EE0A8";

function computeColors(base: BaseColors): ThemeColors {
  const { bg, ink, accent, highlight, cover } = base;
  const dark = luminance(bg) < luminance(ink);
  const [darkest, lightest] = dark ? [bg, ink] : [ink, bg];

  // Karty odrobinę jaśniejsze od tła (na ciemnym: odrobinę bliżej tekstu), ale nigdy kosztem czytelności.
  const surface =
    ramp(dark ? mix(bg, ink, 0.07) : mix(bg, WHITE, 0.75), bg, 10).find((c) => enough(ink, c, 7) && enough(accent, c, 3)) ?? bg;
  const grid = mix(bg, ink, 0.14);
  const accentSoft = ramp(mix(bg, accent, dark ? 0.25 : 0.14), bg, 14).find((c) => enough(ink, c, 4.5)) ?? bg;
  const muted = ramp(mix(ink, bg, 0.4), ink, 20).find((c) => enough(c, bg, 4.5) && enough(c, accentSoft, 4)) ?? ink;

  // Napis na kolorze przewodnim jest też napisem na zieleni poprawnej odpowiedzi, więc dobieramy je razem.
  let trio: { onAccent: string; good: string; goodSoft: string } | undefined;
  search: for (const on of [WHITE, darkest, BLACK, lightest]) {
    if (!enough(on, accent, 4.5)) continue;
    for (const good of around(luminance(on) > 0.5 ? GREEN_UNDER_LIGHT : GREEN_UNDER_DARK)) {
      if (!enough(on, good, 4.5)) continue;
      const goodSoft = ramp(mix(bg, good, dark ? 0.3 : 0.16), bg, 8).find((c) => enough(good, c, 3) && enough(ink, c, 4.5));
      if (goodSoft) {
        trio = { onAccent: on, good, goodSoft };
        break search;
      }
    }
  }
  trio ??= {
    onAccent: contrast(WHITE, accent) >= contrast(BLACK, accent) ? WHITE : BLACK,
    good: GREEN_UNDER_LIGHT,
    goodSoft: mix(bg, GREEN_UNDER_LIGHT, 0.16),
  };

  const onCover =
    [WHITE, lightest, darkest, BLACK].find((c) => enough(c, cover, 7)) ??
    (contrast(WHITE, cover) >= contrast(BLACK, cover) ? WHITE : BLACK);
  const onCoverSoft = ramp(mix(onCover, cover, 0.25), onCover, 10).find((c) => enough(c, cover, 4.5)) ?? onCover;
  const caption = ramp(darkest, BLACK, 10).find((c) => enough(WHITE, c, 7)) ?? BLACK;

  return {
    bg,
    paper: bg,
    surface,
    ink,
    muted,
    grid,
    accent,
    accentSoft,
    highlight,
    ...trio,
    cover,
    onCover,
    onCoverSoft,
    caption,
    captionInk: WHITE,
  };
}

const colorCache = new Map<string, ThemeColors>();

/** Pełny zestaw kolorów motywu z pięciu kolorów nauczyciela. Te same kolory zawsze dają ten sam wynik. */
export function deriveColors(base: BaseColors): ThemeColors {
  const key = BASE_KEYS.map((k) => base[k]).join();
  let colors = colorCache.get(key);
  if (!colors) {
    if (colorCache.size > 300) colorCache.clear();
    colors = computeColors(base);
    colorCache.set(key, colors);
  }
  return colors;
}

/** Własny motyw w tej samej postaci co gotowe, więc slajdy, filmiki i eksport traktują go tak samo. */
export function ownToTheme(o: OwnTheme): Theme {
  return {
    id: o.id,
    name: o.name,
    hint: "Twój motyw, ułożony w profilu.",
    dark: luminance(o.base.bg) < luminance(o.base.ink),
    colors: deriveColors(o.base),
    font: o.font,
    deco: o.deco,
    own: true,
  };
}

export const ownThemesToThemes = (list: readonly OwnTheme[]): Theme[] => list.map(ownToTheme);

/** Za którą z barw nauczyciela odpowiada para z CONTRAST_RULES (tło jest prawie w każdej, więc liczy się druga strona). */
function ruleOwner(fg: ColorKey): BaseKey {
  if (fg === "accent" || fg === "onAccent" || fg === "good") return "accent";
  if (fg === "onCover" || fg === "onCoverSoft") return "cover";
  return "ink";
}

export interface OwnThemeProblem {
  key: BaseKey;
  text: string;
}

const ratio = (v: number) => `${(Math.floor(v * 10) / 10).toFixed(1).replace(".", ",")} : 1`;

/** Co w kolorach nauczyciela jest za mało czytelne, po ludzku. Pusta lista: motyw przechodzi tak jak gotowe. */
export function ownThemeProblems(base: BaseColors): OwnThemeProblem[] {
  const c = deriveColors(base);
  const failing = CONTRAST_RULES.filter(([fg, bg, min]) => !(contrast(c[fg], c[bg]) >= min));
  const keys = BASE_KEYS.filter((k) => failing.some(([fg]) => ruleOwner(fg) === k));
  return keys.map((key) => {
    if (key === "ink") {
      const r = contrast(base.ink, base.bg);
      return {
        key,
        text:
          r < 7
            ? `Tekst jest za słabo widoczny na tle: kontrast ${ratio(r)}, a potrzeba co najmniej 7 : 1.`
            : "Tekst jest za słabo widoczny na jaśniejszych polach motywu (karty, wyróżnienia).",
      };
    }
    if (key === "accent") {
      const r = contrast(base.accent, base.bg);
      return {
        key,
        text:
          r < 4.5
            ? `Kolor przewodni ginie na tle: tytuły i strzałki w tym kolorze miałyby kontrast ${ratio(r)}, a potrzeba co najmniej 4,5 : 1.`
            : "Na kolorze przewodnim żaden napis nie byłby dobrze widoczny.",
      };
    }
    return {
      key,
      text: `Napis na slajdzie tytułowym byłby za słabo widoczny: najlepszy możliwy kontrast to ${ratio(contrast(c.onCover, base.cover))}, a potrzeba co najmniej 7 : 1.`,
    };
  });
}

const failsFor = (b: BaseColors, key: BaseKey) => ownThemeProblems(b).some((p) => p.key === key);

/** Biel albo czerń: ta, która ma większy kontrast z danym kolorem. */
const farthest = (c: string) => (contrast(BLACK, c) >= contrast(WHITE, c) ? BLACK : WHITE);

/** Kierunek poprawki: kolor zostaje po tej stronie tła, po której wybrał go nauczyciel (ciemniejszy zostaje ciemniejszy). */
const sideOf = (color: string, bg: string) => (luminance(color) <= luminance(bg) ? BLACK : WHITE);
const opposite = (c: string) => (c === BLACK ? WHITE : BLACK);

/**
 * Propozycja poprawki: najmniejsza zmiana jasności kolorów nauczyciela, po której motyw jest czytelny.
 * Odcienie zostają te same, a ciemny tekst na jasnym tle zostaje ciemny (i odwrotnie).
 * Nic nie zmienia się samo: nauczyciel widzi propozycję i decyduje. Zwraca null, gdy nie ma czego poprawiać.
 */
export function proposeFix(base: BaseColors): BaseColors | null {
  if (!ownThemeProblems(base).length) return null;
  let b = { ...base };

  if (failsFor(b, "ink")) {
    const toward = sideOf(b.ink, b.bg);
    const inkFor = (bg: string) => nudge(b.ink, toward, (c) => enough(c, bg, 7.05));
    let bg = b.bg;
    let ink = inkFor(bg);
    if (!ink) {
      // Nawet czarny (albo biały) tekst nie wystarcza na tym tle: tło przesuwa się o tyle, ile trzeba.
      bg = ramp(b.bg, opposite(toward), 100).find((c) => inkFor(c) !== null) ?? opposite(toward);
      ink = inkFor(bg) ?? toward;
    }
    b = { ...b, bg, ink };
    if (failsFor(b, "ink")) b = { ...b, ink: nudge(b.ink, toward, (c) => !failsFor({ ...b, ink: c }, "ink")) ?? toward };
  }

  if (failsFor(b, "accent")) {
    const passes = (c: string) => !failsFor({ ...b, accent: c }, "accent");
    const fix = (toward: string) => {
      const quick = nudge(b.accent, toward, (c) => enough(c, b.bg, 4.55));
      return quick && (passes(quick) ? quick : nudge(quick, toward, passes));
    };
    const toward = sideOf(b.accent, b.bg);
    b = { ...b, accent: fix(toward) ?? fix(opposite(toward)) ?? farthest(b.bg) };
  }

  if (failsFor(b, "cover")) {
    const toward = farthest(b.cover);
    const best = (c: string) => Math.max(...[WHITE, BLACK, b.ink, b.bg].map((x) => contrast(x, c)));
    const quick = nudge(b.cover, toward, (c) => best(c) >= 7.05) ?? toward;
    const passes = (c: string) => !failsFor({ ...b, cover: c }, "cover");
    b = { ...b, cover: passes(quick) ? quick : (nudge(quick, toward, passes) ?? toward) };
  }

  return b;
}

const isFont = (v: unknown): v is ThemeFont => typeof v === "string" && (THEME_FONTS as readonly string[]).includes(v);
const isDeco = (v: unknown): v is SlideDeco => typeof v === "string" && (SLIDE_DECOS as readonly string[]).includes(v);

/**
 * Własne motywy z zapisanych danych (profil, kopia zapasowa). Wpis bez poprawnych pięciu kolorów
 * albo z powtórzonym id jest pomijany; brakująca nazwa, krój albo ozdoba dostają wartości domyślne.
 */
export function reviveOwnThemes(raw: unknown): OwnTheme[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnTheme[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Partial<Record<keyof OwnTheme, unknown>>;
    if (typeof o.id !== "string" || !o.id.startsWith(OWN_THEME_PREFIX) || out.some((x) => x.id === o.id)) continue;
    const rawBase = (o.base && typeof o.base === "object" ? o.base : {}) as Record<string, unknown>;
    const colors = BASE_KEYS.map((k) => (typeof rawBase[k] === "string" ? normalizeHex(rawBase[k] as string) : null));
    if (colors.some((c) => !c || !isHexColor(c))) continue;
    const name = typeof o.name === "string" ? o.name.trim().slice(0, MAX_THEME_NAME) : "";
    out.push({
      id: o.id,
      name: name || "Mój motyw",
      base: Object.fromEntries(BASE_KEYS.map((k, i) => [k, colors[i]!])) as BaseColors,
      font: isFont(o.font) ? o.font : "sans",
      deco: isDeco(o.deco) ? o.deco : "stripe",
    });
    if (out.length >= MAX_OWN_THEMES) break;
  }
  return out;
}

/** Nowy własny motyw na start: kolory, krój i ozdoba wzięte z gotowego motywu. */
export function newOwnTheme(id: string, from: Theme = DEFAULT_THEME, name = ""): OwnTheme {
  return { id: `${OWN_THEME_PREFIX}${id}`, name, base: baseOf(from), font: from.font, deco: from.deco };
}
