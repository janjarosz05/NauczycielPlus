/**
 * Sceny filmiku. Każda scena to dane (nie program): rodzaj + treść + czas trwania.
 * Silnik animacji (render.ts) zamienia je na obraz w danej chwili, a język scen (code.ts)
 * pozwala czytać i pisać je jako krótki kod.
 */
import { readingDuration } from "./reading";

export type SceneKind = "plansza" | "punkty" | "kroki" | "wykres" | "schemat" | "os-czasu" | "pytanie";

interface Base {
  /** Czas trwania sceny w sekundach. */
  duration: number;
  /** Napis na dole ekranu (jak napisy w filmie). */
  caption?: string;
}

export interface PlanszaScene extends Base {
  kind: "plansza";
  title: string;
  subtitle?: string;
}

export interface PunktyScene extends Base {
  kind: "punkty";
  title?: string;
  items: string[];
}

export interface Step {
  text: string;
  /** Komentarz do kroku, np. „odejmuję 3 od obu stron”. */
  note?: string;
}

export interface KrokiScene extends Base {
  kind: "kroki";
  title?: string;
  steps: Step[];
}

export interface GraphPoint {
  x: number;
  y: number;
  label?: string;
}

export interface WykresScene extends Base {
  kind: "wykres";
  title?: string;
  /** Wzór funkcji, np. „2x + 1”. Liczy go bezpieczny parser z expr.ts. */
  fn: string;
  x: [number, number];
  /** Bez zakresu y silnik dobiera go sam. */
  y?: [number, number];
  points: GraphPoint[];
}

export interface SchematScene extends Base {
  kind: "schemat";
  title?: string;
  items: string[];
}

export interface TimelineEvent {
  date: string;
  label: string;
}

export interface OsCzasuScene extends Base {
  kind: "os-czasu";
  title?: string;
  events: TimelineEvent[];
}

export interface PytanieScene extends Base {
  kind: "pytanie";
  question: string;
  options: string[];
  /** Indeks poprawnej odpowiedzi (0 = A). */
  answer: number;
}

export type SceneSpec =
  | PlanszaScene
  | PunktyScene
  | KrokiScene
  | WykresScene
  | SchematScene
  | OsCzasuScene
  | PytanieScene;

/** Scena bez czasu trwania (np. zanim dobierzemy czas domyślny). */
export type SceneContent = SceneSpec extends infer S ? (S extends SceneSpec ? Omit<S, "duration"> : never) : never;

export const LETTERS = "ABCD";

export const LIMITS = {
  minDuration: 2,
  maxDuration: 30,
  maxItems: 6,
  minChain: 2,
  minOptions: 2,
  maxOptions: 4,
  maxPoints: 6,
};

export interface SceneKindInfo {
  kind: SceneKind;
  /** Nazwa dla nauczyciela. */
  label: string;
  /** Nazwa w kodzie sceny: „rodzaj: …”. */
  code: string;
  /** Do czego się nadaje. */
  description: string;
  /** Polecenia, których można użyć w tej scenie (ściąga). */
  help: [string, string][];
}

export const SCENE_KINDS: Record<SceneKind, SceneKindInfo> = {
  plansza: {
    kind: "plansza",
    label: "Plansza tytułowa",
    code: "plansza",
    description: "Duży tytuł na początek filmiku albo nowego rozdziału.",
    help: [
      ["tytuł: …", "duży napis na środku"],
      ["podtytuł: …", "mniejszy napis pod tytułem (opcjonalnie)"],
    ],
  },
  punkty: {
    kind: "punkty",
    label: "Lista punktów",
    code: "punkty",
    description: "Punkty pojawiają się po kolei, jeden po drugim.",
    help: [
      ["tytuł: …", "nagłówek sceny (opcjonalnie)"],
      ["- punkt", `jedna linia = jeden punkt (najwyżej ${LIMITS.maxItems})`],
    ],
  },
  kroki: {
    kind: "kroki",
    label: "Kroki rozwiązania",
    code: "kroki",
    description: "Rozwiązanie albo przekształcenie krok po kroku, z komentarzem do kroku.",
    help: [
      ["tytuł: …", "nagłówek sceny (opcjonalnie)"],
      ["- 2x + 3 = 11 | komentarz", `krok i komentarz po „ | ” (najwyżej ${LIMITS.maxItems} kroków)`],
    ],
  },
  wykres: {
    kind: "wykres",
    label: "Wykres funkcji",
    code: "wykres",
    description: "Osie, rysowanie wykresu i zaznaczone punkty.",
    help: [
      ["tytuł: …", "nagłówek sceny (domyślnie wzór funkcji)"],
      ["funkcja: 2x + 1", "wzór z x, np. x^2 - 4, sin(x), sin(x°), |x|, sqrt(x)"],
      ["x: -5..5", "zakres osi x, np. -2π..2π, a przy x° w stopniach: 0..360"],
      ["y: -4..10", "zakres osi y (opcjonalnie, inaczej dobrany sam)"],
      ["punkt: 0; 1 | opis", `punkt na wykresie z opisem (najwyżej ${LIMITS.maxPoints})`],
    ],
  },
  schemat: {
    kind: "schemat",
    label: "Schemat (proces)",
    code: "schemat",
    description: "Etapy połączone strzałkami: proces, przyczyna i skutek.",
    help: [
      ["tytuł: …", "nagłówek sceny (opcjonalnie)"],
      ["- etap", `kolejne etapy, połączone strzałkami (${LIMITS.minChain}–${LIMITS.maxItems})`],
    ],
  },
  "os-czasu": {
    kind: "os-czasu",
    label: "Oś czasu",
    code: "oś czasu",
    description: "Daty i wydarzenia pojawiające się na osi.",
    help: [
      ["tytuł: …", "nagłówek sceny (opcjonalnie)"],
      ["- 966 | Chrzest Polski", `data i wydarzenie (${LIMITS.minChain}–${LIMITS.maxItems})`],
    ],
  },
  pytanie: {
    kind: "pytanie",
    label: "Pytanie do klasy",
    code: "pytanie",
    description: "Pytanie z odpowiedziami, czas do namysłu i pokazanie poprawnej.",
    help: [
      ["pytanie: …", "treść pytania"],
      ["- odpowiedź", `kolejne odpowiedzi A, B, C… (${LIMITS.minOptions}–${LIMITS.maxOptions})`],
      ["odpowiedź: B", "litera poprawnej odpowiedzi"],
    ],
  },
};

export const SCENE_KIND_LIST = Object.values(SCENE_KINDS);

/** Polecenia wspólne dla wszystkich scen (ściąga). */
export const COMMON_HELP: [string, string][] = [
  ["rodzaj: …", SCENE_KIND_LIST.map((k) => k.code).join(", ")],
  ["czas: 8", `czas sceny w sekundach (najwyżej ${LIMITS.maxDuration}); edytor powie, gdy treść potrzebuje więcej czasu albo tekstu jest za dużo do przeczytania`],
  ["napis: …", "napis na dole ekranu (opcjonalnie)"],
  ["# …", "notatka dla Ciebie, nie widać jej w filmiku"],
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const half = (v: number) => Math.round(v * 2) / 2;

/**
 * Czas sceny, gdy kod go nie podaje: tyle, żeby uczeń zdążył przeczytać cały tekst
 * w wygodnym tempie (reading.ts), ale nie krócej, niż potrzebuje rytm animacji.
 */
export function defaultDuration(s: SceneContent): number {
  return Math.min(LIMITS.maxDuration, Math.max(pacing(s), readingDuration(s)));
}

/** Rytm animacji: ile trwa scena z daną liczbą elementów, gdy tekstu jest niewiele. */
function pacing(s: SceneContent): number {
  switch (s.kind) {
    case "plansza":
      return 4;
    case "punkty":
      return half(clamp(2 + 1.8 * s.items.length, 5, 14));
    case "kroki":
      return half(clamp(2 + 2.2 * s.steps.length, 6, 16));
    case "wykres":
      return half(clamp(6 + 1.2 * s.points.length, 7, 14));
    case "schemat":
      return half(clamp(2 + 1.8 * s.items.length, 6, 14));
    case "os-czasu":
      return half(clamp(2.5 + 1.8 * s.events.length, 6, 14));
    case "pytanie":
      return 10;
  }
}

export const totalDuration = (scenes: SceneSpec[]) => scenes.reduce((sum, s) => sum + s.duration, 0);

/** Opis sceny słowami: dla czytników ekranu i jako tekst zastępczy obrazu. */
export function describeScene(s: SceneSpec): string {
  const kind = SCENE_KINDS[s.kind].label;
  switch (s.kind) {
    case "plansza":
      return `${kind}: ${s.title}${s.subtitle ? `, ${s.subtitle}` : ""}`;
    case "punkty":
    case "schemat":
      return `${kind}${s.title ? `: ${s.title}` : ""}. ${s.items.join("; ")}`;
    case "kroki":
      return `${kind}${s.title ? `: ${s.title}` : ""}. ${s.steps.map((st) => st.text).join("; ")}`;
    case "wykres":
      return `${kind}: y = ${s.fn}`;
    case "os-czasu":
      return `${kind}${s.title ? `: ${s.title}` : ""}. ${s.events.map((e) => `${e.date} ${e.label}`).join("; ")}`;
    case "pytanie":
      return `${kind}: ${s.question}`;
  }
}
