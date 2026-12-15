/**
 * Udawane AI dla klasówki z tekstem lekcji: zadania ze zdań wklejonego tekstu, każde z cytatem „skąd”.
 * Prawdziwe AI ułoży ciekawsze zadania. To wystarcza, żeby w trybie próbnym zobaczyć, jak działa
 * „skąd”, pokrycie fragmentów i sprawdzanie dat oraz nazw.
 */
import { factsOf, sentencesOf, splitPassages } from "../exams/material";
import type { TaskDraft, TaskType } from "../types";
import type { ProposeTasksInput } from "./provider";

/** Zdanie tekstu lekcji i numer fragmentu, z którego pochodzi. */
export interface Spot {
  sentence: string;
  passage: number;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const usable = (s: string) => s.length >= 25 && s.length <= 320 && s.split(/\s+/).length >= 5;

/**
 * Zdania tekstu na zmianę z kolejnych fragmentów (pierwsze zdanie każdego fragmentu, potem drugie…),
 * żeby kilka zadań objęło różne części lekcji. `focus`: tylko te fragmenty, o które prosi nauczyciel.
 */
export function spots(material: string, focus?: string[]): Spot[] {
  const passages = splitPassages(material);
  const wanted = focus?.length ? new Set(focus.map(norm)) : null;
  const pick = (only: Set<string> | null) =>
    passages.map((p, i) => (only && !only.has(norm(p)) ? [] : sentencesOf(p).filter(usable).map((sentence) => ({ sentence, passage: i }))));
  let lists = pick(wanted);
  // Tekst lekcji zmienił się od chwili, gdy liczono pominięte fragmenty: bierzemy cały.
  if (!lists.some((l) => l.length)) lists = pick(null);
  const out: Spot[] = [];
  for (let round = 0; lists.some((l) => l.length > round); round++) {
    for (const l of lists) if (l[round]) out.push(l[round]);
  }
  return out;
}

const NUMBER = /\b\d{3,4}\b/;
const LONG_WORD = /[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]{7,}/g;

const replaceFirst = (text: string, what: string, by: string) => {
  const at = text.indexOf(what);
  return at < 0 ? text : text.slice(0, at) + by + text.slice(at + what.length);
};

/** Inny rok tej samej epoki, żeby błędna odpowiedź nie była oczywista. */
function shifted(year: number, k: number): number {
  const deltas = [10, -20, 50, -5, 100, 25, -50];
  for (let i = 0; i < deltas.length; i++) {
    const y = year + deltas[(k + i) % deltas.length];
    if (y > 0 && y !== year) return y;
  }
  return year + 1;
}

type Target = { text: string; kind: "number" | "name" | "word" };

/** Co można zasłonić w zdaniu, od najlepszego: liczbę, nazwę własną, ostatnie dłuższe słowo (zwykle sedno zdania). */
function targets(sentence: string): Target[] {
  const facts = factsOf(sentence);
  const out: Target[] = [];
  const number = facts.find((f) => /^\d{2,}$/.test(f));
  if (number) out.push({ text: number, kind: "number" });
  const name = facts.find((f) => !/^\d+$/.test(f) && !/^[IVXLCDM]+$/.test(f));
  if (name) out.push({ text: name, kind: "name" });
  const word = (sentence.match(LONG_WORD) ?? []).filter((w) => w === w.toLowerCase()).at(-1);
  if (word) out.push({ text: word, kind: "word" });
  return out;
}

/** Trzy błędne odpowiedzi tego samego rodzaju z całego tekstu lekcji (albo przesunięte lata). */
function distractors(material: string, t: Target, n: number): string[] | null {
  const prefix = (w: string) => w.toLowerCase().slice(0, 4);
  const words = (w: string) => w.split(" ").length;
  let pool: string[];
  if (t.kind === "number") pool = [0, 1, 2].map((k) => String(shifted(Number(t.text), n + k * 2)));
  // Nazwy o tej samej liczbie słów, żeby żadna odpowiedź nie odstawała od reszty.
  else if (t.kind === "name") pool = factsOf(material).filter((f) => !/^\d+$/.test(f) && !/^[IVXLCDM]+$/.test(f) && words(f) === words(t.text));
  else pool = [...new Set(material.match(LONG_WORD) ?? [])].filter((w) => w === w.toLowerCase());
  const unique = [...new Set(pool)].filter((w) => prefix(w) !== prefix(t.text));
  if (unique.length < 3) return null;
  const start = n % unique.length;
  return [0, 1, 2].map((k) => unique[(start + k) % unique.length]);
}

/** Wstawia dobrą odpowiedź na pozycję zależną od numeru zadania; zwraca odpowiedzi i literę klucza. */
function withAnswer(right: string, wrong: string[], n: number): { options: string[]; answer: string } {
  const at = n % 4;
  const options = [...wrong.slice(0, at), right, ...wrong.slice(at)];
  return { options, answer: "ABCD"[at] };
}

/** Zadanie danego typu ze zdania tekstu lekcji. Zawsze z dosłownym cytatem w `source`. */
export function taskFromSpot(type: TaskType, spot: Spot, input: ProposeTasksInput, n: number): TaskDraft {
  const material = input.material ?? "";
  const s = spot.sentence;
  const why = `Przykładowa propozycja (udawane AI) ze zdania z fragmentu ${spot.passage + 1} tekstu lekcji. Prawdziwe AI ułoży zadanie ciekawiej, a logika sprawdzi je tak samo.`;
  const base = { source: s, rationale: why };
  const year = s.match(NUMBER)?.[0];

  switch (type) {
    case "prawda-falsz": {
      if (year && n % 2 === 1) {
        const fake = String(shifted(Number(year), n));
        return { ...base, type, content: replaceFirst(s, year, fake), answer: "Fałsz", points: 1, rationale: `${why} W tekście jest ${year}, w zdaniu ${fake}.` };
      }
      return { ...base, type, content: s, answer: "Prawda", points: 1 };
    }
    case "uzupelnianie": {
      const t = targets(s)[0];
      if (!t) break;
      return { ...base, type, content: `Uzupełnij zdanie: ${replaceFirst(s, t.text, "________")}`, answer: t.text, points: 1 };
    }
    case "zamkniete": {
      if (year) {
        const fakes = [0, 1, 2].map((k) => replaceFirst(s, year, String(shifted(Number(year), n + k * 2))));
        if (new Set(fakes).size === 3) {
          return { ...base, type, content: "Które zdanie jest zgodne z tekstem lekcji?", ...withAnswer(s, fakes, n), points: 1 };
        }
      }
      for (const t of targets(s)) {
        const wrong = distractors(material, t, n);
        if (!wrong) continue;
        return {
          ...base,
          type,
          content: `Wybierz odpowiedź, która uzupełnia zdanie z lekcji: ${replaceFirst(s, t.text, "________")}`,
          ...withAnswer(t.text, wrong, n),
          points: 1,
        };
      }
      return { ...base, type: "prawda-falsz", content: s, answer: "Prawda", points: 1 };
    }
    case "obliczeniowe":
      break;
    case "otwarte":
      break;
  }
  return {
    ...base,
    type: "otwarte",
    content: `Wyjaśnij własnymi słowami, co znaczy to zdanie z lekcji: „${s}”`,
    answer: `Uczeń oddaje sens zdania własnymi słowami: ${s}`,
    points: 2,
  };
}

/** Zdania, z których są już zadania (w klasówce albo właśnie odrzucone): nie układamy z nich kolejnych. */
export function usedSources(input: ProposeTasksInput): Set<string> {
  const drafts = [...(input.existing ?? []), ...(input.rejected ?? []).map((r) => r.draft)];
  return new Set(drafts.map((d) => d.source && norm(d.source)).filter((s): s is string => Boolean(s)));
}
