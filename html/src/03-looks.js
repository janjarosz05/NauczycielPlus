// Wygląd materiałów: motywy slajdów (gotowe i własne nauczyciela) i style wydruku klasówki.
//
// To ten sam zestaw co w aplikacji Next.js (src/lib/themes.ts, src/lib/color.ts,
// src/lib/export/sheetStyle.ts), przepisany na zwykły JavaScript. Motyw i styl to tylko wygląd:
// nie zmieniają treści, kolejności ani punktów.
//
// Kolory trafiają na stronę jako zmienne CSS ustawiane przez el.style.setProperty (CSSOM).
// Polityka CSP strony tego nie blokuje, w przeciwieństwie do atrybutu style w HTML.

// ---------------------------------------------------------------------------------------------
// Rachunki na kolorach #RRGGBB: jasność i kontrast według WCAG oraz mieszanie

const WHITE = "#FFFFFF";
const BLACK = "#000000";

const isHexColor = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Kolor w jednolitym zapisie: wielkie litery, z krzyżykiem. Przyjmuje też „abc”, „#abc” i „aabbcc”. */
function normalizeHex(v) {
  const s = String(v ?? "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) return `#${[...s].map((c) => c + c).join("")}`.toUpperCase();
  if (/^[0-9a-f]{6}$/i.test(s)) return `#${s}`.toUpperCase();
  return null;
}

const channels = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

/** Jasność koloru według WCAG (0 czarny, 1 biały). */
function luminance(hex) {
  if (!isHexColor(hex)) return Number.NaN;
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = channels(hex).map((v) => lin(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Kontrast dwóch kolorów według WCAG: od 1 (ten sam kolor) do 21 (czarny na białym). */
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Kolor pośredni: t = 0 daje a, t = 1 daje b. */
function mix(a, b, t) {
  const [x, y] = [channels(a), channels(b)];
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

/** Najmniejsza zmiana jasności koloru w stronę `target`, po której `ok` jest spełnione, albo null. */
function nudge(color, target, ok, steps = 100) {
  for (let i = 0; i <= steps; i++) {
    const c = mix(color, target, i / steps);
    if (ok(c)) return c;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Gotowe motywy slajdów

/** Krój pisma slajdów. Wszystkie trzy są w Windows i macOS. */
const CSS_FONT = {
  sans: 'Calibri, Carlito, "Segoe UI", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", "DejaVu Serif", serif',
  friendly: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
};
const THEME_FONTS = ["sans", "serif", "friendly"];
const FONT_LABELS = { sans: "Prosty (Calibri)", serif: "Klasyczny (Georgia)", friendly: "Przyjazny (Trebuchet MS)" };

/** Ozdoba slajdu z treścią: cienki pasek u góry, tytuł w kolorowej belce albo pionowy pasek z lewej. */
const SLIDE_DECOS = ["stripe", "band", "side"];
const DECO_LABELS = { stripe: "Pasek u góry", band: "Tytuł w kolorowej belce", side: "Pasek z lewej" };

const THEMES = [
  {
    id: "szalwia",
    name: "Szałwia",
    hint: "Spokojna zieleń na jasnym tle. Domyślny wygląd materiałów.",
    font: "sans",
    deco: "stripe",
    colors: { bg: "#F7F5EF", paper: "#FFFFFF", surface: "#FFFFFF", ink: "#1F2A27", muted: "#5F6B66", grid: "#E2DED3", accent: "#2F5D50", onAccent: "#FFFFFF", accentSoft: "#DCE8E3", highlight: "#E9B44C", good: "#2E7D4F", goodSoft: "#DDF0E4", cover: "#2F5D50", onCover: "#FFFFFF", onCoverSoft: "#DCE8E3", caption: "#1F2A27", captionInk: "#FFFFFF" },
  },
  {
    id: "tablica",
    name: "Tablica",
    hint: "Ciemna zieleń szkolnej tablicy i kolory kredy. Dobrze wygląda na ekranie w jasnej sali.",
    font: "sans",
    deco: "stripe",
    colors: { bg: "#1E3A32", paper: "#1E3A32", surface: "#284A40", ink: "#F4F1E6", muted: "#B9C7BF", grid: "#3A5F53", accent: "#F2CF63", onAccent: "#1E2B26", accentSoft: "#2F5548", highlight: "#FF9F80", good: "#8EE0A8", goodSoft: "#2B5A45", cover: "#173029", onCover: "#F4F1E6", onCoverSoft: "#B9C7BF", caption: "#0F211C", captionInk: "#FFFFFF" },
  },
  {
    id: "atrament",
    name: "Atrament",
    hint: "Granat na białym tle i klasyczny krój pisma. Poważny, dobry dla starszych klas i do druku.",
    font: "serif",
    deco: "side",
    colors: { bg: "#FFFFFF", paper: "#FFFFFF", surface: "#FFFFFF", ink: "#14213D", muted: "#56607A", grid: "#D9DEE8", accent: "#1F3A6E", onAccent: "#FFFFFF", accentSoft: "#E3E9F5", highlight: "#C9962B", good: "#1F7A4D", goodSoft: "#DDF0E4", cover: "#14213D", onCover: "#FFFFFF", onCoverSoft: "#C9D3E8", caption: "#14213D", captionInk: "#FFFFFF" },
  },
  {
    id: "kredki",
    name: "Kredki",
    hint: "Ciepłe tło, pomarańcz i turkus. Żywy, dla młodszych klas.",
    font: "friendly",
    deco: "band",
    colors: { bg: "#FFF8EC", paper: "#FFF8EC", surface: "#FFFFFF", ink: "#2B2118", muted: "#6E5F52", grid: "#F0E2CC", accent: "#C2410C", onAccent: "#FFFFFF", accentSoft: "#FFE3CC", highlight: "#0E9AA7", good: "#2E7D4F", goodSoft: "#DDF0E4", cover: "#0F4C5C", onCover: "#FFFFFF", onCoverSoft: "#FFE3CC", caption: "#2B2118", captionInk: "#FFFFFF" },
  },
  {
    id: "noc",
    name: "Noc",
    hint: "Ciemne tło i jasny tekst. Nie razi na projektorze w zaciemnionej sali.",
    font: "sans",
    deco: "side",
    colors: { bg: "#151A22", paper: "#151A22", surface: "#1F2733", ink: "#EEF1F6", muted: "#A7B0BF", grid: "#2F3A4B", accent: "#7FB2FF", onAccent: "#0E1420", accentSoft: "#233247", highlight: "#FFC857", good: "#6FD59A", goodSoft: "#1E4032", cover: "#0E131A", onCover: "#FFFFFF", onCoverSoft: "#A7B0BF", caption: "#000000", captionInk: "#FFFFFF" },
  },
  {
    id: "kontrast",
    name: "Kontrast",
    hint: "Czarny tekst na białym tle i mocne kolory. Najczytelniejszy, także dla słabiej widzących.",
    font: "sans",
    deco: "band",
    colors: { bg: "#FFFFFF", paper: "#FFFFFF", surface: "#FFFFFF", ink: "#000000", muted: "#3D3D3D", grid: "#BDBDBD", accent: "#0B3D91", onAccent: "#FFFFFF", accentSoft: "#FFF3B0", highlight: "#D94F00", good: "#0B6B2F", goodSoft: "#D7F2DF", cover: "#000000", onCover: "#FFFFFF", onCoverSoft: "#FFE066", caption: "#000000", captionInk: "#FFFFFF" },
  },
  {
    id: "lawenda",
    name: "Lawenda",
    hint: "Fiolet z różowym akcentem na jasnym tle. Łagodny i trochę mniej szkolny.",
    font: "friendly",
    deco: "stripe",
    colors: { bg: "#F7F4FB", paper: "#FFFFFF", surface: "#FFFFFF", ink: "#241B33", muted: "#645A75", grid: "#E4DCF0", accent: "#5B3E8A", onAccent: "#FFFFFF", accentSoft: "#E9E0F5", highlight: "#E0709B", good: "#2E7D4F", goodSoft: "#DDF0E4", cover: "#5B3E8A", onCover: "#FFFFFF", onCoverSoft: "#E9E0F5", caption: "#241B33", captionInk: "#FFFFFF" },
  },
];
const DEFAULT_THEME = THEMES[0];

// ---------------------------------------------------------------------------------------------
// Czytelność: pary „tekst albo kształt na tle” z najmniejszym kontrastem, jaki uznajemy za czytelny
// (4,5 zwykły tekst, 3 duży tekst i grafika, 7 tekst główny). Te same reguły co w aplikacji.

const CONTRAST_RULES = [
  ["ink", "bg", 7],
  ["ink", "paper", 7],
  ["ink", "surface", 7],
  ["ink", "accentSoft", 4.5],
  ["ink", "goodSoft", 4.5],
  ["muted", "bg", 4.5],
  ["muted", "paper", 4.5],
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
function contrastProblems(c) {
  return CONTRAST_RULES.filter(([fg, bg, min]) => !(contrast(c[fg], c[bg]) >= min)).map(([fg, bg, min]) => `${fg} na ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)} (potrzeba ${min})`);
}

// ---------------------------------------------------------------------------------------------
// Własne motywy: nauczyciel wybiera pięć kolorów, resztę wylicza deriveColors tak,
// żeby każda para z CONTRAST_RULES była czytelna, o ile się da.

const BASE_KEYS = ["bg", "ink", "accent", "highlight", "cover"];
const BASE_LABELS = {
  bg: { label: "Tło", hint: "Tło slajdów z treścią." },
  ink: { label: "Tekst", hint: "Zwykły tekst na tle." },
  accent: { label: "Kolor przewodni", hint: "Tytuły, pasek albo belka slajdu." },
  highlight: { label: "Drugi kolor", hint: "Kreska pod tytułem i drobne ozdoby. Nie niesie tekstu." },
  cover: { label: "Slajd tytułowy", hint: "Tło pierwszego slajdu z tytułem lekcji." },
};
const OWN_THEME_PREFIX = "wlasny-";
const MAX_OWN_THEMES = 12;
const MAX_THEME_NAME = 40;

/** Kolory nauczyciela wzięte z gotowego motywu: punkt wyjścia do własnego. */
const baseOf = (t) => ({ bg: t.colors.paper, ink: t.colors.ink, accent: t.colors.accent, highlight: t.colors.highlight, cover: t.colors.cover });

const ramp = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));
function around(center, n = 12) {
  const out = [center];
  for (let i = 1; i <= n; i++) out.push(mix(center, BLACK, i / n), mix(center, WHITE, i / n));
  return out;
}
const enough = (a, b, min) => contrast(a, b) >= min;
const GREEN_UNDER_LIGHT = "#2E7D4F";
const GREEN_UNDER_DARK = "#8EE0A8";

function computeColors(base) {
  const { bg, ink, accent, highlight, cover } = base;
  const dark = luminance(bg) < luminance(ink);
  const [darkest, lightest] = dark ? [bg, ink] : [ink, bg];
  const surface = ramp(dark ? mix(bg, ink, 0.07) : mix(bg, WHITE, 0.75), bg, 10).find((c) => enough(ink, c, 7) && enough(accent, c, 3)) ?? bg;
  const grid = mix(bg, ink, 0.14);
  const accentSoft = ramp(mix(bg, accent, dark ? 0.25 : 0.14), bg, 14).find((c) => enough(ink, c, 4.5)) ?? bg;
  const muted = ramp(mix(ink, bg, 0.4), ink, 20).find((c) => enough(c, bg, 4.5) && enough(c, accentSoft, 4)) ?? ink;

  // Napis na kolorze przewodnim jest też napisem na zieleni poprawnej odpowiedzi, więc dobieramy je razem.
  let trio;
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
  trio ??= { onAccent: contrast(WHITE, accent) >= contrast(BLACK, accent) ? WHITE : BLACK, good: GREEN_UNDER_LIGHT, goodSoft: mix(bg, GREEN_UNDER_LIGHT, 0.16) };

  const onCover = [WHITE, lightest, darkest, BLACK].find((c) => enough(c, cover, 7)) ?? (contrast(WHITE, cover) >= contrast(BLACK, cover) ? WHITE : BLACK);
  const onCoverSoft = ramp(mix(onCover, cover, 0.25), onCover, 10).find((c) => enough(c, cover, 4.5)) ?? onCover;
  const caption = ramp(darkest, BLACK, 10).find((c) => enough(WHITE, c, 7)) ?? BLACK;
  return { bg, paper: bg, surface, ink, muted, grid, accent, accentSoft, highlight, ...trio, cover, onCover, onCoverSoft, caption, captionInk: WHITE };
}

const colorCache = new Map();
/** Pełny zestaw kolorów motywu z pięciu kolorów nauczyciela. Te same kolory zawsze dają ten sam wynik. */
function deriveColors(base) {
  const key = BASE_KEYS.map((k) => base[k]).join();
  let colors = colorCache.get(key);
  if (!colors) {
    if (colorCache.size > 300) colorCache.clear();
    colors = computeColors(base);
    colorCache.set(key, colors);
  }
  return colors;
}

/** Własny motyw w tej samej postaci co gotowe, więc slajdy, pokaz i wydruk traktują go tak samo. */
const ownToTheme = (o) => ({ id: o.id, name: o.name, hint: "Twój motyw, ułożony w Ustawieniach.", font: o.font, deco: o.deco, colors: deriveColors(o.base), own: true });

function ruleOwner(fg) {
  if (fg === "accent" || fg === "onAccent" || fg === "good") return "accent";
  if (fg === "onCover" || fg === "onCoverSoft") return "cover";
  return "ink";
}

const ratioText = (v) => `${(Math.floor(v * 10) / 10).toFixed(1).replace(".", ",")} : 1`;

/** Co w kolorach nauczyciela jest za mało czytelne, po ludzku. Pusta lista: motyw przechodzi tak jak gotowe. */
function ownThemeProblems(base) {
  const c = deriveColors(base);
  const failing = CONTRAST_RULES.filter(([fg, bg, min]) => !(contrast(c[fg], c[bg]) >= min));
  const keys = BASE_KEYS.filter((k) => failing.some(([fg]) => ruleOwner(fg) === k));
  return keys.map((key) => {
    if (key === "ink") {
      const r = contrast(base.ink, base.bg);
      return { key, text: r < 7 ? `Tekst jest za słabo widoczny na tle: kontrast ${ratioText(r)}, a potrzeba co najmniej 7 : 1.` : "Tekst jest za słabo widoczny na jaśniejszych polach motywu (wyróżnienia)." };
    }
    if (key === "accent") {
      const r = contrast(base.accent, base.bg);
      return { key, text: r < 4.5 ? `Kolor przewodni ginie na tle: tytuły w tym kolorze miałyby kontrast ${ratioText(r)}, a potrzeba co najmniej 4,5 : 1.` : "Na kolorze przewodnim żaden napis nie byłby dobrze widoczny." };
    }
    return { key, text: `Napis na slajdzie tytułowym byłby za słabo widoczny: najlepszy możliwy kontrast to ${ratioText(contrast(c.onCover, base.cover))}, a potrzeba co najmniej 7 : 1.` };
  });
}

const failsFor = (b, key) => ownThemeProblems(b).some((p) => p.key === key);
const farthest = (c) => (contrast(BLACK, c) >= contrast(WHITE, c) ? BLACK : WHITE);
const sideOf = (color, bg) => (luminance(color) <= luminance(bg) ? BLACK : WHITE);
const opposite = (c) => (c === BLACK ? WHITE : BLACK);

/**
 * Propozycja poprawki: najmniejsza zmiana jasności kolorów nauczyciela, po której motyw jest czytelny.
 * Odcienie zostają te same. Nic nie zmienia się samo: nauczyciel widzi propozycję i decyduje.
 */
function proposeFix(base) {
  if (!ownThemeProblems(base).length) return null;
  let b = { ...base };
  if (failsFor(b, "ink")) {
    const toward = sideOf(b.ink, b.bg);
    const inkFor = (bg) => nudge(b.ink, toward, (c) => enough(c, bg, 7.05));
    let bg = b.bg;
    let ink = inkFor(bg);
    if (!ink) {
      bg = ramp(b.bg, opposite(toward), 100).find((c) => inkFor(c) !== null) ?? opposite(toward);
      ink = inkFor(bg) ?? toward;
    }
    b = { ...b, bg, ink };
    if (failsFor(b, "ink")) b = { ...b, ink: nudge(b.ink, toward, (c) => !failsFor({ ...b, ink: c }, "ink")) ?? toward };
  }
  if (failsFor(b, "accent")) {
    const passes = (c) => !failsFor({ ...b, accent: c }, "accent");
    const fix = (toward) => {
      const quick = nudge(b.accent, toward, (c) => enough(c, b.bg, 4.55));
      return quick && (passes(quick) ? quick : nudge(quick, toward, passes));
    };
    const toward = sideOf(b.accent, b.bg);
    b = { ...b, accent: fix(toward) ?? fix(opposite(toward)) ?? farthest(b.bg) };
  }
  if (failsFor(b, "cover")) {
    const toward = farthest(b.cover);
    const best = (c) => Math.max(...[WHITE, BLACK, b.ink, b.bg].map((x) => contrast(x, c)));
    const quick = nudge(b.cover, toward, (c) => best(c) >= 7.05) ?? toward;
    const passes = (c) => !failsFor({ ...b, cover: c }, "cover");
    b = { ...b, cover: passes(quick) ? quick : (nudge(quick, toward, passes) ?? toward) };
  }
  return b;
}

/** Własne motywy z zapisanych danych. Wpis bez poprawnych pięciu kolorów albo z powtórzonym id jest pomijany. */
function reviveOwnThemes(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const o of raw) {
    if (!o || typeof o !== "object") continue;
    if (typeof o.id !== "string" || !o.id.startsWith(OWN_THEME_PREFIX) || out.some((x) => x.id === o.id)) continue;
    const rawBase = o.base && typeof o.base === "object" ? o.base : {};
    const colors = BASE_KEYS.map((k) => normalizeHex(rawBase[k]));
    if (colors.some((c) => !c)) continue;
    const name = typeof o.name === "string" ? o.name.trim().slice(0, MAX_THEME_NAME) : "";
    out.push({
      id: o.id,
      name: name || "Mój motyw",
      base: Object.fromEntries(BASE_KEYS.map((k, i) => [k, colors[i]])),
      font: THEME_FONTS.includes(o.font) ? o.font : "sans",
      deco: SLIDE_DECOS.includes(o.deco) ? o.deco : "stripe",
    });
    if (out.length >= MAX_OWN_THEMES) break;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Który motyw ma materiał

const ownThemeList = () => (state.settings.ownThemes || []).map(ownToTheme);
const findTheme = (id) => (id ? THEMES.find((t) => t.id === id) || ownThemeList().find((t) => t.id === id) : undefined);

/** Motyw na start z Ustawień (usunięty własny motyw daje domyślny). */
const defaultTheme = () => findTheme(state.settings.slideTheme) || DEFAULT_THEME;

/** Motyw prezentacji: wybrany przy niej, a gdy nic nie wybrano (albo motyw usunięto), ten z Ustawień. */
const themeFor = (p) => findTheme(p?.theme) || defaultTheme();

/** Ile prezentacji ma dany motyw wybrany wprost. */
const themeUsage = (id) => state.presentations.filter((p) => p.theme === id).length;

/** Ten sam motyw czarno na białym (wydruk oszczędzający tusz): krój i ozdoba zostają. */
function blackAndWhite(t) {
  const c = { ...t.colors, paper: WHITE, ink: BLACK, muted: "#333333", accent: BLACK, onAccent: WHITE, highlight: BLACK, cover: WHITE, onCover: BLACK, onCoverSoft: "#333333" };
  return { ...t, id: `${t.id}-cb`, colors: c };
}

/** Zmienne CSS motywu dla slajdu i miniatury. */
function themeVars(t) {
  const c = t.colors;
  return {
    "--sl-paper": c.paper,
    "--sl-ink": c.ink,
    "--sl-muted": c.muted,
    "--sl-accent": c.accent,
    "--sl-on-accent": c.onAccent,
    "--sl-highlight": c.highlight,
    "--sl-cover": c.cover,
    "--sl-on-cover": c.onCover,
    "--sl-on-cover-soft": c.onCoverSoft,
    "--sl-font": CSS_FONT[t.font] || CSS_FONT.sans,
    // Calibri jest wąski, pozostałe kroje są szersze: dostają trochę mniejsze litery, jak w PPTX.
    "--sl-k": t.font === "sans" ? "1" : "0.92",
  };
}

// ---------------------------------------------------------------------------------------------
// Style wydruku arkusza klasówki. Dotyczą arkusza ucznia; klucz zawsze wygląda tak samo.
// Arkusz jest czarno-biały, więc style różnią się układem, a nie kolorami.

const SHEET_STYLES = [
  { id: "klasyczny", name: "Klasyczny", hint: "Pismo 11 pkt i kropkowane linie na odpowiedź.", fontSize: 11, answer: "lines", lineGap: 24, lines: { otwarte: 5, obliczeniowe: 6 }, taskGap: 16, frame: false, tight: false },
  { id: "oszczedny", name: "Oszczędny", hint: "Mniejsze pismo, węższe marginesy i mniej linii. Więcej zadań na kartce.", fontSize: 10, answer: "lines", lineGap: 20, lines: { otwarte: 3, obliczeniowe: 4 }, taskGap: 10, frame: false, tight: true },
  { id: "duzy-druk", name: "Duży druk", hint: "Pismo 16 pkt i szerokie linie. Dla uczniów, którym trudno czytać drobny druk.", fontSize: 16, answer: "lines", lineGap: 32, lines: { otwarte: 5, obliczeniowe: 6 }, taskGap: 22, frame: false, tight: false },
  { id: "kratka", name: "W kratkę", hint: "Zamiast linii kratka 5 mm jak w zeszycie. Wygodna do obliczeń i rysunków.", fontSize: 11, answer: "grid", lineGap: 24, lines: { otwarte: 5, obliczeniowe: 6 }, taskGap: 16, frame: false, tight: false },
  { id: "ramki", name: "Z ramkami", hint: "Każde zadanie w ramce, z polem na zdobyte punkty. Szybciej się sprawdza i sumuje.", fontSize: 11, answer: "lines", lineGap: 24, lines: { otwarte: 5, obliczeniowe: 6 }, taskGap: 12, frame: true, tight: false },
];
const DEFAULT_SHEET_STYLE = SHEET_STYLES[0];
/** Nazwy stylów z pierwszej wersji pliku HTML. */
const LEGACY_SHEET_STYLE = { duzy: "duzy-druk" };

const findSheetStyle = (id) => SHEET_STYLES.find((s) => s.id === (LEGACY_SHEET_STYLE[id] || id));
/** Styl klasówki: wybrany przy niej, a gdy nic nie wybrano, ten z Ustawień. */
const sheetStyleFor = (exam) => findSheetStyle(exam?.print?.style) || findSheetStyle(state.settings.sheetStyle) || DEFAULT_SHEET_STYLE;

/** Bok kratki: 5 mm w punktach. */
const GRID_PT = 14.173;
const writingLinesFor = (type, st) => (type === "otwarte" ? st.lines.otwarte : type === "obliczeniowe" ? st.lines.obliczeniowe : 0);
const gridRowsFor = (type, st) => Math.round((writingLinesFor(type, st) * st.lineGap) / GRID_PT);
