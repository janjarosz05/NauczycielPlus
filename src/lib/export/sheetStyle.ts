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

export interface SheetStyle {
  id: SheetStyleId;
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
}

export const SHEET_STYLES: readonly SheetStyle[] = [
  {
    id: "klasyczny",
    name: "Klasyczny",
    hint: "Pismo 11 pkt i kropkowane linie na odpowiedź. Tak wyglądały arkusze do tej pory.",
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
export const DEFAULT_SHEET_STYLE = SHEET_STYLES[0];

export const isSheetStyleId = (v: unknown): v is SheetStyleId =>
  typeof v === "string" && (SHEET_STYLE_IDS as readonly string[]).includes(v);

/** Styl o danej nazwie. Nieznana albo pusta nazwa daje styl klasyczny. */
export function sheetStyleOf(id: unknown): SheetStyle {
  return SHEET_STYLES.find((s) => s.id === id) ?? DEFAULT_SHEET_STYLE;
}

/** Styl klasówki: wybrany przy niej, a gdy nauczyciel nic nie wybrał, domyślny z profilu. */
export function resolveSheetStyle(own: unknown, fromProfile?: unknown): SheetStyle {
  return isSheetStyleId(own) ? sheetStyleOf(own) : sheetStyleOf(fromProfile);
}

/** Bok kratki: 5 mm w punktach. */
export const GRID_PT = 14.173;

/** Ile linijek do pisania zostawić pod zadaniem (0: zadanie nie potrzebuje miejsca na pisanie). */
export function writingLinesFor(type: TaskType, style: SheetStyle): number {
  if (type === "otwarte") return style.lines.otwarte;
  if (type === "obliczeniowe") return style.lines.obliczeniowe;
  return 0;
}

/** Ile rzędów kratki zajmuje to samo miejsce, które w stylu z liniami zajęłyby linie. */
export function gridRowsFor(type: TaskType, style: SheetStyle): number {
  return Math.round((writingLinesFor(type, style) * style.lineGap) / GRID_PT);
}
