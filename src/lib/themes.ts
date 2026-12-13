/**
 * Motywy wyglądu prezentacji i filmików: kolory, krój pisma i ozdoba slajdu.
 *
 * Motyw to tylko wygląd. Nie zmienia treści, układu ani czasu scen, więc strażnik prawdy
 * i kontrola miejsca na tekst działają tak samo w każdym motywie.
 * Wybiera go nauczyciel: domyślny w profilu, inny przy konkretnej prezentacji albo filmiku.
 */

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
  id: ThemeId;
  name: string;
  /** Jedno zdanie dla nauczyciela: jak to wygląda i kiedy się przydaje. */
  hint: string;
  dark: boolean;
  colors: ThemeColors;
  font: ThemeFont;
  deco: SlideDeco;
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

/** Motyw o danej nazwie. Nieznana albo pusta nazwa (stare zapisy, uszkodzony plik) daje motyw domyślny. */
export function themeOf(id: unknown): Theme {
  return THEMES.find((t) => t.id === id) ?? DEFAULT_THEME;
}

/** Motyw materiału: wybrany przy nim, a gdy nauczyciel nic nie wybrał, domyślny z profilu. */
export function resolveTheme(own: unknown, fromProfile?: unknown): Theme {
  return isThemeId(own) ? themeOf(own) : themeOf(fromProfile);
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

/** Jasność koloru według WCAG (0 czarny, 1 biały). */
export function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return Number.NaN;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Kontrast dwóch kolorów według WCAG: od 1 (ten sam kolor) do 21 (czarny na białym). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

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
