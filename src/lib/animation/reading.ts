/**
 * Tempo czytania: czy uczeń zdąży przeczytać to, co widać w scenie.
 *
 * Liczymy wyrazy i liczby widoczne na ekranie (tytuł, punkty, kroki, opisy punktów, napis
 * na dole) i dzielimy przez czas sceny. Czas domyślny dobieramy pod 2 słowa na sekundę,
 * a powyżej 2,5 słowa na sekundę edytor ostrzega. Te liczby to założenie wzięte z norm
 * napisów filmowych (około 12–15 znaków na sekundę dla młodszych widzów), a nie pomiar
 * w klasie. Po testach z nauczycielami zmienia się je tutaj, w jednym miejscu.
 */
import { prettyFormula } from "./expr";
import type { SceneContent, SceneSpec } from "./scene";

export const READING = {
  /** Tempo, pod które dobieramy czas sceny, gdy kod go nie podaje. */
  comfortable: 2,
  /** Powyżej tego tempa edytor ostrzega, że uczniowie mogą nie zdążyć przeczytać. */
  max: 2.5,
};

/** Słowo to każdy kawałek tekstu między spacjami, w którym jest litera albo cyfra: w „2x + 3 = 11” są 3 słowa. */
export function countWords(text: string | undefined): number {
  if (!text) return 0;
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Teksty, które uczeń czyta w scenie. Bez podpisów osi i liter odpowiedzi: na nie wystarczy rzut oka. */
export function sceneTexts(s: SceneContent): string[] {
  const out: (string | undefined)[] = [];
  switch (s.kind) {
    case "plansza":
      out.push(s.title, s.subtitle);
      break;
    case "punkty":
    case "schemat":
      out.push(s.title, ...s.items);
      break;
    case "kroki":
      out.push(s.title, ...s.steps.flatMap((st) => [st.text, st.note]));
      break;
    case "os-czasu":
      out.push(s.title, ...s.events.flatMap((e) => [e.date, e.label]));
      break;
    case "wykres":
      out.push(s.title || `y = ${prettyFormula(s.fn)}`, ...s.points.map((p) => p.label));
      break;
    case "pytanie":
      out.push(s.question, ...s.options);
      break;
  }
  out.push(s.caption);
  return out.filter((t): t is string => !!t?.trim());
}

/** Liczba słów do przeczytania. Para współrzędnych punktu, np. „(2; 5)”, liczy się jak jedno słowo. */
export function sceneWords(s: SceneContent): number {
  const coords = s.kind === "wykres" ? s.points.length : 0;
  return sceneTexts(s).reduce((n, t) => n + countWords(t), 0) + coords;
}

const roundUpHalf = (v: number) => Math.ceil(v * 2 - 1e-9) / 2;

/** Ile sekund potrzeba, żeby przeczytać scenę w wygodnym tempie (w górę do pół sekundy). */
export function readingDuration(s: SceneContent): number {
  return roundUpHalf(sceneWords(s) / READING.comfortable);
}

/** Najkrótszy czas, przy którym tempo nie przekracza granicy ostrzeżenia. */
export function minReadingDuration(s: SceneContent): number {
  return roundUpHalf(sceneWords(s) / READING.max);
}

export interface Tempo {
  words: number;
  /** Słowa na sekundę. */
  perSecond: number;
  /** Szybciej niż READING.max: uczniowie mogą nie zdążyć przeczytać. */
  tooFast: boolean;
  /** Najkrótszy czas bez ostrzeżenia. */
  minSeconds: number;
}

export function readingTempo(s: SceneSpec): Tempo {
  const words = sceneWords(s);
  const perSecond = words / s.duration;
  return { words, perSecond, tooFast: perSecond > READING.max + 1e-9, minSeconds: minReadingDuration(s) };
}

/** Tempo słowami: „1,6 słowa na sekundę” (przy ułamku zawsze „słowa”). */
export function tempoText(perSecond: number): string {
  return `${perSecond.toFixed(1).replace(".", ",")} słowa na sekundę`;
}
