/**
 * Style wydruku klasówki: wielkość pisma, marginesy i miejsce na odpowiedź.
 *
 * Styl dotyczy arkusza dla ucznia. Nie zmienia treści zadań, ich kolejności ani punktów,
 * a klucz odpowiedzi zawsze wygląda tak samo. Arkusz drukuje się na czarno-biało,
 * dlatego style różnią się układem, a nie kolorami.
 */
import type { TaskType } from "../types";

export const SHEET_STYLE_IDS = ["klasyczny", "oszczedny", "duzy-druk", "kratka", "ramki"] as const;
export type SheetStyleId = (typeof SHEET_STYLE_IDS)[number];

/** Wersja dostosowana nie jest na liście stylów do wyboru: pobiera się ją osobnym przyciskiem obok zwykłego arkusza. */
export const ADAPTED_STYLE_ID = "dostosowany";

export interface SheetStyle {
  id: SheetStyleId | typeof ADAPTED_STYLE_ID;
  name: string;
  /** Jedno zdanie dla nauczyciela: czym ten styl różni się od klasycznego. */
  hint: string;
  /** Wielkość pisma w punktach. */
  fontSize: number;
  /** Margines strony w punktach (48 pt to około 1,7 cm). */
  margin: number;
  /** Miejsce na odpowiedź: kropkowane linie albo kratka 5 mm jak w zeszycie. */
  answer: "lines" | "grid";
  /** Odstęp między liniami do pisania, w punktach. */
  lineGap: number;
  /** Ile linii do pisania dostaje zadanie otwarte i obliczeniowe. */
  lines: { otwarte: number; obliczeniowe: number };
  /** Odstęp po zadaniu, w punktach. */
  taskGap: number;
  /** Ramka wokół zadania i pole, w które nauczyciel wpisuje zdobyte punkty. */
  frame: boolean;
  /** Krój pisma w pliku Word. PDF ma zawsze ten sam krój (Roboto), bo jest wbudowany w plik. */
  docxFont: string;
  /**
   * Wersja dostosowana (dysleksja, dysgrafia, ADHD, spektrum autyzmu): przy każdym zadaniu jedno jasne
   * polecenie, bez kursywy, bez czasu na arkuszu. Te same zadania, kolejność, litery odpowiedzi i klucz.
   */
  adapted?: boolean;
  /** Interlinia, czyli wysokość wiersza względem pisma. Bez pola: 1,2. */
  lineHeight?: number;
  /** Dodatkowy odstęp między literami, w punktach. Bez pola: 0. */
  letterSpacing?: number;
  /** Ile linii zadania miały przed ściśnięciem (ustawia tightenStyle). Zadania za dużo punktów zachowują więcej. */
  untightLines?: { otwarte: number; obliczeniowe: number };
}

/** Styl z listy do wyboru (każdy poza wersją dostosowaną). */
export type ListedSheetStyle = SheetStyle & { id: SheetStyleId };

export const SHEET_STYLES: readonly ListedSheetStyle[] = [
  {
    id: "klasyczny",
    name: "Klasyczny",
    hint: "Pismo 11 pkt i cienkie linie na odpowiedź. Przy każdym zadaniu miejsce na zdobyte punkty.",
    fontSize: 11,
    margin: 48,
    answer: "lines",
    lineGap: 24,
    lines: { otwarte: 5, obliczeniowe: 6 },
    taskGap: 16,
    frame: false,
    docxFont: "Calibri",
  },
  {
    id: "oszczedny",
    name: "Oszczędny",
    hint: "Mniejsze pismo, węższe marginesy i mniej linii na odpowiedź. Więcej zadań na kartce.",
    fontSize: 10,
    margin: 36,
    answer: "lines",
    lineGap: 20,
    lines: { otwarte: 3, obliczeniowe: 4 },
    taskGap: 10,
    frame: false,
    docxFont: "Calibri",
  },
  {
    id: "duzy-druk",
    name: "Duży druk",
    hint: "Pismo 16 pkt i szerokie linie do pisania. Dla uczniów, którym trudno czytać drobny druk.",
    fontSize: 16,
    margin: 48,
    answer: "lines",
    lineGap: 32,
    lines: { otwarte: 5, obliczeniowe: 6 },
    taskGap: 22,
    frame: false,
    docxFont: "Verdana",
  },
  {
    id: "kratka",
    name: "W kratkę",
    hint: "Zamiast linii kratka 5 mm jak w zeszycie. Wygodna do obliczeń i rysunków.",
    fontSize: 11,
    margin: 48,
    answer: "grid",
    lineGap: 24,
    lines: { otwarte: 5, obliczeniowe: 6 },
    taskGap: 16,
    frame: false,
    docxFont: "Calibri",
  },
  {
    id: "ramki",
    name: "Z ramkami",
    hint: "Każde zadanie w ramce, z polem na zdobyte punkty. Szybciej się sprawdza i sumuje.",
    fontSize: 11,
    margin: 48,
    answer: "lines",
    lineGap: 24,
    lines: { otwarte: 5, obliczeniowe: 6 },
    taskGap: 12,
    frame: true,
    docxFont: "Calibri",
  },
];

export const DEFAULT_SHEET_STYLE_ID: SheetStyleId = "klasyczny";
export const DEFAULT_SHEET_STYLE: ListedSheetStyle = SHEET_STYLES[0];

/**
 * Wersja dostosowana, oparta na zaleceniach dla uczniów z dysleksją (pismo bezszeryfowe co najmniej 12 pkt,
 * interlinia 1,5, trochę szersze odstępy między literami, wyrównanie do lewej, bez kursywy), z dysgrafią
 * (szersze linie do pisania) oraz z ADHD i w spektrum autyzmu (każde zadanie osobno, w ramce, z jednym
 * dosłownym poleceniem). Na arkuszu nie ma żadnego oznaczenia, że to inna wersja.
 */
export const ADAPTED_STYLE: SheetStyle = {
  id: ADAPTED_STYLE_ID,
  name: "Wersja dostosowana",
  hint: "Te same zadania i klucz. Pismo 14 pkt, interlinia 1,5, każde zadanie w ramce z jasnym poleceniem i szersze linie do pisania.",
  fontSize: 14,
  margin: 48,
  answer: "lines",
  lineGap: 34,
  lines: { otwarte: 5, obliczeniowe: 6 },
  taskGap: 14,
  frame: true,
  docxFont: "Verdana",
  adapted: true,
  lineHeight: 1.5,
  letterSpacing: 0.4,
};

/**
 * Jedno polecenie pod treścią zadania w wersji dostosowanej: krótkie zdania, dosłownie co zrobić i gdzie.
 * Treści zadania nie zmienia, dopowiada tylko, jak zapisać odpowiedź.
 */
export const TASK_GUIDE: Record<TaskType, string> = {
  zamkniete: "Zakreśl literę przy jednej dobrej odpowiedzi.",
  "prawda-falsz": "Zakreśl P, jeśli zdanie jest prawdziwe. Zakreśl F, jeśli jest fałszywe.",
  uzupelnianie: "Wpisz brakujące słowa w puste miejsca.",
  otwarte: "Napisz odpowiedź na liniach pod zadaniem.",
  obliczeniowe: "Zapisz obliczenia na liniach. Wynik wpisz przy słowie „Odpowiedź”.",
};

/** Ile razy najwyżej ściskamy arkusz, żeby oszczędzić kartkę. */
export const MAX_TIGHTEN = 2;

/**
 * Ten sam styl, trochę ciaśniej: mniej linii do pisania, mniejsze odstępy. Pismo zostaje takie samo,
 * a miejsca na odpowiedź nigdy nie jest mniej niż 3 linie (4 przy obliczeniach). Zadanie za kilka punktów
 * zachowuje co najmniej linię więcej, niż ma punktów (patrz writingLinesFor).
 */
export function tightenStyle<S extends SheetStyle>(st: S, level: number): S {
  if (level <= 0) return st;
  return {
    ...st,
    untightLines: st.untightLines ?? st.lines,
    lines: { otwarte: Math.max(3, st.lines.otwarte - level), obliczeniowe: Math.max(4, st.lines.obliczeniowe - level) },
    taskGap: Math.round(st.taskGap * (1 - 0.3 * level)),
    lineGap: Math.max(Math.round(st.fontSize * 1.8), st.lineGap - 2 * level),
  };
}

export const isSheetStyleId = (v: unknown): v is SheetStyleId =>
  typeof v === "string" && (SHEET_STYLE_IDS as readonly string[]).includes(v);

/** Styl o danej nazwie. Nieznana albo pusta nazwa daje styl klasyczny. */
export function sheetStyleOf(id: unknown): ListedSheetStyle {
  return SHEET_STYLES.find((s) => s.id === id) ?? DEFAULT_SHEET_STYLE;
}

/** Styl klasówki: wybrany przy niej, a gdy nauczyciel nic nie wybrał, domyślny z profilu. */
export function resolveSheetStyle(own: unknown, fromProfile?: unknown): ListedSheetStyle {
  return isSheetStyleId(own) ? sheetStyleOf(own) : sheetStyleOf(fromProfile);
}

/** Bok kratki: 5 mm w punktach. */
export const GRID_PT = 14.173;

/**
 * Ile linijek do pisania zostawić pod zadaniem (0: zadanie nie potrzebuje miejsca na pisanie).
 * W ściśniętym arkuszu zadanie za `points` punktów dostaje co najmniej points + 1 linii,
 * ale nie więcej niż miało przed ściśnięciem.
 */
export function writingLinesFor(type: TaskType, style: SheetStyle, points = 0): number {
  if (type !== "otwarte" && type !== "obliczeniowe") return 0;
  const lines = style.lines[type];
  const before = style.untightLines?.[type];
  return before === undefined ? lines : Math.max(lines, Math.min(before, Math.ceil(points) + 1));
}

/** Ile rzędów kratki zajmuje to samo miejsce, które w stylu z liniami zajęłyby linie. */
export function gridRowsFor(type: TaskType, style: SheetStyle, points = 0): number {
  return Math.round((writingLinesFor(type, style, points) * style.lineGap) / GRID_PT);
}
