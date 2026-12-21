/**
 * Klasówka z tekstu lekcji: logika, która sprawdza zadania AI na tle tekstu wklejonego przez nauczyciela
 * (fragment podręcznika, notatki z lekcji, źródło historyczne).
 *
 * - Dzieli tekst na fragmenty (akapity, a długie akapity na kilka zdań).
 * - Przy każdym zadaniu wskazuje fragment, z którego ono jest („skąd”), po wspólnych słowach.
 * - Sprawdza cytat, na który powołuje się AI: czy naprawdę jest w tekście.
 * - Wyłapuje daty, liczby i nazwy własne z zadania i klucza, których w tekście nie ma. Na historii
 *   i WOS-ie to najczęstszy błąd AI: pewnie podana data albo nazwisko spoza lekcji.
 * - Liczy, które fragmenty lekcji mają już zadanie, a które nie (pokrycie).
 *
 * Słowa porównujemy po początkach (pierwsze litery), bo polskie końcówki się zmieniają:
 * „Henryk Walezy” i „Henryka Walezego” to dla logiki ta sama osoba.
 * Logika niczego nie zmienia i niczego nie blokuje: mówi, co widzi, a decyduje nauczyciel.
 */
import type { Check } from "../animation/checks";
import type { TaskDraft } from "../types";
import { answerIndex, filledOptions } from "./draft";

/** Najdłuższy tekst lekcji, jaki przyjmujemy (około 4 stron podręcznika). */
export const MATERIAL_MAX = 12_000;

/** Fragment tekstu lekcji: akapit albo kilka zdań długiego akapitu. */
export interface Passage {
  index: number;
  text: string;
  stems: Set<string>;
}

export interface MaterialIndex {
  passages: Passage[];
  /** Wszystkie słowa tekstu w postaci do porównań (do szukania nazw własnych). */
  words: Set<string>;
  /** Cały tekst w postaci do porównań (małe litery, bez interpunkcji). */
  flat: string;
}

const UPPER = "A-ZĄĆĘŁŃÓŚŹŻ";
const LETTER = "a-ząćęłńóśźż";
const WORD = new RegExp(`[${UPPER}${LETTER}0-9]+`, "g");

/** Słowa, które nic nie mówią o treści: spójniki, zaimki i słowa z poleceń. */
const STOP = new Set(
  (
    "się jest nie tak jak czy ten tego tej tych tym tymi jego jej ich przez przy dla pod nad oraz lub albo też także może " +
    "można już jeszcze tylko bardzo więc gdy kiedy jako aby żeby był była było byli były być będzie mają miał miała mieć " +
    "który która które którego której których którym jaki jaka jakie dlaczego wyjaśnij opisz podaj zadanie oblicz uzasadnij " +
    "zakreśl prawda fałsz odpowiedź odpowiedzi własnymi słowami przykład przykłady zdanie zdania tekst tekście materiale " +
    "lekcji wpisz napisz dwa dwie trzy argumenty argument oceń porównaj wymień jakie jaką jakim czym czego sobie swoje"
  ).split(" "),
);

const tokens = (text: string) => (text.toLowerCase().match(WORD) ?? []).filter((w) => w.length >= 3 || /^\d{2,}$/.test(w));

/** Początek słowa, po którym porównujemy (polskie końcówki się zmieniają). Liczby bez zmian. */
const stem = (w: string) => (/^\d+$/.test(w) ? w : w.slice(0, 5));

const stemsOf = (text: string) => new Set(tokens(text).filter((w) => !STOP.has(w)).map(stem));

/** Tekst do porównań: małe litery, jednolite cudzysłowy, bez interpunkcji i podwójnych spacji. */
const flatten = (text: string) =>
  ` ${(text.toLowerCase().match(WORD) ?? []).join(" ")} `;

/** Zdania tekstu. Skrót „r.” albo „w.” przed małą literą (np. „w 1569 r. zawarto”) nie kończy zdania. */
export function sentencesOf(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(new RegExp(`(?<=[.!?…])\\s+(?=[${UPPER}„"(0-9])`))
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Dzieli tekst na fragmenty. Pusta linia kończy akapit; pojedyncze złamania linii (typowe po skopiowaniu
 * z PDF) łączymy w jeden akapit. Akapit dłuższy niż ~600 znaków dzielimy na kawałki po kilka zdań,
 * a krótki tytuł bez kropki dołączamy do akapitu pod nim.
 */
export function splitPassages(material: string): string[] {
  const text = material.replace(/\r/g, "").trim();
  const lines = text.split("\n").filter((l) => l.trim());
  // Bez pustych linii: gdy linie są długie, to akapit w linii (kopia ze strony albo z Worda);
  // gdy krótkie, to łamanie wierszy z PDF i cały tekst jest jednym blokiem do podziału na zdania.
  const perLine = !/\n\s*\n/.test(text) && lines.length > 1 && text.length / lines.length > 150;
  const raw = (perLine ? lines : text.split(/\n\s*\n/)).map((b) => b.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
  // Tytuł albo śródtytuł (krótka linia bez kropki) dołączamy do następnego akapitu: sam nie jest fragmentem do zadań.
  const blocks: string[] = [];
  let heading = "";
  for (const b of raw) {
    if (b.length < 80 && !/[.!?…:;]$/.test(b)) {
      heading = heading ? `${heading}. ${b}` : b;
      continue;
    }
    blocks.push(heading ? `${heading}. ${b}` : b);
    heading = "";
  }
  if (heading) {
    if (blocks.length) blocks[blocks.length - 1] += ` ${heading}.`;
    else blocks.push(heading);
  }
  const out: string[] = [];
  for (const block of blocks) {
    if (block.length <= 600) {
      out.push(block);
      continue;
    }
    let chunk = "";
    for (const s of sentencesOf(block)) {
      if (chunk && chunk.length + s.length > 450) {
        out.push(chunk);
        chunk = "";
      }
      chunk = chunk ? `${chunk} ${s}` : s;
    }
    if (chunk) out.push(chunk);
  }
  return out;
}

export function indexMaterial(material: string | undefined): MaterialIndex | null {
  const text = (material ?? "").trim();
  if (!text) return null;
  const passages = splitPassages(text).map((t, index) => ({ index, text: t, stems: stemsOf(t) }));
  return { passages, words: new Set((text.toLowerCase().match(WORD) ?? []).map(canon)), flat: flatten(text) };
}

// ---------------------------------------------------------------------------------------------
// Daty, liczby i nazwy własne

const ROMAN = /^[IVXLCDM]{2,}$/;
const CAPITAL = new RegExp(`^[${UPPER}]`);
const WORD_CASED = new RegExp(`[${UPPER}${LETTER}0-9]+`, "g");

/**
 * Fakty, które da się sprawdzić w tekście: liczby (co najmniej dwucyfrowe, np. lata), wieki zapisane
 * rzymsko (XVI) i nazwy własne (słowa wielką literą, z pominięciem początku zdania).
 * `short`: krótki tekst (odpowiedź, klucz) — tam liczy się także pierwsze słowo.
 */
export function factsOf(text: string, short = false): string[] {
  const facts: string[] = [];
  let name: string[] = [];
  let prevEnd = -1;
  const flush = () => {
    if (name.length) facts.push(name.join(" "));
    name = [];
  };
  for (const m of text.matchAll(WORD_CASED)) {
    const w = m[0];
    const at = m.index;
    // Kolejne słowa wielką literą to jedna nazwa („Henryk Walezy”), chyba że dzieli je przecinek albo kropka.
    if (name.length && text.slice(prevEnd, at).trim()) flush();
    prevEnd = at + w.length;
    const before = text.slice(0, at).replace(/["„“”«»(\[\s]+$/, "");
    const sentenceStart = before === "" || /[.!?…:]$/.test(before);
    if (/^\d{2,}$/.test(w) || ROMAN.test(w)) {
      flush();
      facts.push(w);
    } else if (CAPITAL.test(w) && w.length >= 2 && (short || !sentenceStart)) {
      name.push(w);
    } else {
      flush();
    }
  }
  flush();
  return [...new Set(facts)];
}

const commonPrefix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

/**
 * Postać do porównań: „Rzeczpospolita” odmienia się w środku słowa (Rzecząpospolitą, Rzeczypospolitej),
 * a ó i ń wymieniają się z o i n (Kraków – Krakowie, Wołyń – Wołyniu).
 */
const canon = (w: string) => w.replace(/^rzecz[ąy]pospolit/, "rzeczpospolit").replace(/ó/g, "o").replace(/ń/g, "n");

/**
 * Czy słowo (w dowolnej formie) jest w tekście: wspólny początek co najmniej 4 litery, a różnią się
 * tylko końcówki (najwyżej 4 litery). „Henryka” i „Henryk” to to samo słowo; „Jagiełło” i „Jagiellonów” nie.
 */
function wordInText(word: string, idx: MaterialIndex): boolean {
  const w = canon(word.toLowerCase());
  if (idx.words.has(w)) return true;
  if (w.length < 4) return false;
  for (const t of idx.words) {
    const p = commonPrefix(w, t);
    if (p >= 4 && Math.max(w.length - p, t.length - p) <= 4) return true;
  }
  return false;
}

/** Czy fakt (liczba, wiek, nazwa) jest w tekście lekcji. Nazwa z kilku słów: każde słowo musi być w tekście. */
export function factInText(fact: string, idx: MaterialIndex): boolean {
  if (/^\d+$/.test(fact)) return idx.flat.includes(` ${fact} `);
  if (ROMAN.test(fact)) return idx.flat.includes(` ${fact.toLowerCase()} `);
  return fact.split(" ").every((w) => wordInText(w, idx));
}

// ---------------------------------------------------------------------------------------------
// Skąd jest zadanie

/** Tekst zadania, który ma się opierać na lekcji: treść i dobra odpowiedź (dla zamkniętego: ta z listy). */
function taskText(d: TaskDraft): { content: string; answer: string } {
  const at = d.type === "zamkniete" ? answerIndex(d.answer) : null;
  const options = filledOptions(d);
  const answer = d.type === "zamkniete" ? (at !== null ? (options[at] ?? "") : "") : d.type === "prawda-falsz" ? "" : d.answer;
  return { content: d.content, answer };
}

/** Jaka część słów `query` jest we fragmencie. */
const overlap = (query: Set<string>, passage: Passage) => {
  if (!query.size) return 0;
  let hit = 0;
  for (const s of query) if (passage.stems.has(s)) hit++;
  return hit / query.size;
};

function bestPassage(query: Set<string>, idx: MaterialIndex): { passage: Passage | null; score: number } {
  let best: { passage: Passage | null; score: number } = { passage: null, score: 0 };
  for (const p of idx.passages) {
    const score = overlap(query, p);
    if (score > best.score) best = { passage: p, score };
  }
  return best;
}

/** Cytat jest w tekście: dosłownie albo prawie (85% jego słów w jednym fragmencie, np. inna końcówka). */
export function quoteInText(quote: string, idx: MaterialIndex): { found: boolean; passage: Passage | null } {
  const flat = flatten(quote).trim();
  if (!flat) return { found: false, passage: null };
  const q = stemsOf(quote);
  const { passage, score } = bestPassage(q, idx);
  if (idx.flat.includes(` ${flat} `)) return { found: true, passage };
  return { found: q.size >= 4 && score >= 0.85, passage: score >= 0.85 ? passage : null };
}

/** Poniżej tej części wspólnych słów nie twierdzimy, że zadanie jest z danego fragmentu. */
export const MIN_MATCH = 0.3;

export interface Grounding {
  /** Fragment lekcji, z którego jest zadanie, albo null, gdy nie widać. */
  passage: Passage | null;
  /** Co pokazać jako „skąd”: cytat od AI (gdy jest w tekście) albo początek fragmentu. */
  source: string | null;
  /** true: `source` to cytat od AI, który logika znalazła w tekście; false: fragment dobrany po wspólnych słowach. */
  quoted: boolean;
  checks: Check[];
}

/** Wyniki dla tego samego zadania i tekstu. Zmienione zadanie to nowy obiekt, więc pamięć sama się odświeża. */
const known = new WeakMap<MaterialIndex, WeakMap<TaskDraft, Grounding>>();

/** Sprawdza zadanie na tle tekstu lekcji. Ten sam wynik widać na karcie i w pokryciu, a liczy się raz. */
export function groundTask(d: TaskDraft, idx: MaterialIndex): Grounding {
  let byDraft = known.get(idx);
  if (!byDraft) known.set(idx, (byDraft = new WeakMap()));
  let grounding = byDraft.get(d);
  if (!grounding) byDraft.set(d, (grounding = ground(d, idx)));
  return grounding;
}

function ground(d: TaskDraft, idx: MaterialIndex): Grounding {
  const { content, answer } = taskText(d);
  const checks: Check[] = [];
  let passage: Passage | null = null;
  let source: string | null = null;
  let quoted = false;

  const quote = d.source?.trim();
  if (quote) {
    const found = quoteInText(quote, idx);
    if (found.found) {
      passage = found.passage;
      source = quote;
      quoted = true;
      checks.push({ status: "ok", ref: "source", message: "Cytat, na który powołuje się AI, jest w tekście lekcji." });
    } else {
      checks.push({
        status: "problem",
        ref: "source",
        message: `AI powołuje się na zdanie, którego nie ma w tekście lekcji: „${excerpt(quote, 120)}”.`,
      });
    }
  }
  if (!passage) {
    const best = bestPassage(stemsOf(`${content} ${answer}`), idx);
    if (best.score >= MIN_MATCH) {
      passage = best.passage;
      source = source ?? excerpt(best.passage!.text, 200);
    } else if (!quote) {
      checks.push({
        status: "unverified",
        ref: "source",
        message: "Nie widać, z którego fragmentu tekstu lekcji jest to zadanie. Sprawdź, czy nie wykracza poza lekcję.",
      });
    }
  }

  // Fakty: w zadaniu „fałsz” treść celowo zawiera błąd, a rachunki sprawdza strażnik klucza.
  if (d.type !== "obliczeniowe") {
    const facts = [
      ...(d.type === "prawda-falsz" && /^f(?:a[lł]sz|$)/i.test(d.answer.trim()) ? [] : factsOf(content)),
      ...(answer ? factsOf(answer, answer.split(/\s+/).length <= 6) : []),
    ];
    const unique = [...new Set(facts)];
    const missing = unique.filter((f) => !factInText(f, idx));
    const present = unique.filter((f) => !missing.includes(f));
    if (missing.length) {
      checks.push({
        status: "unverified",
        ref: "facts",
        message: `W tekście lekcji nie ma: ${missing.join(", ")}. Sprawdź, czy to się zgadza.`,
      });
    }
    if (present.length) {
      checks.push({ status: "ok", ref: "facts", message: `Daty i nazwy z zadania są w tekście lekcji: ${present.join(", ")}.` });
    }
  }
  return { passage, source, quoted, checks };
}

/** Które fragmenty lekcji mają już zadanie, a które jeszcze nie. */
export function coverage(drafts: TaskDraft[], idx: MaterialIndex): { covered: number; uncovered: Passage[] } {
  const hit = new Set<number>();
  for (const d of drafts) {
    const p = groundTask(d, idx).passage;
    if (p) hit.add(p.index);
  }
  return { covered: hit.size, uncovered: idx.passages.filter((p) => !hit.has(p.index)) };
}

export function excerpt(text: string, max: number): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one;
}
