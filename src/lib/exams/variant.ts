/**
 * Grupa B: logika robi z zadania grupy A wersję dla drugiej grupy. Bez AI.
 *
 * Zasada: logika zmienia tylko to, czego klucz umie sama policzyć.
 * - Zadanie z rachunkiem albo równaniem liniowym w treści dostaje inne liczby, a klucz jest
 *   liczony z nowej treści tą samą logiką, która sprawdza klucz grupy A (strażnik klucza).
 * - Zadanie zamknięte bez rachunku dostaje te same odpowiedzi w innej kolejności.
 * - Każde inne zadanie zostaje takie samo, a nauczyciel widzi dlaczego i może wpisać własną wersję.
 *
 * Każdą wersję z nowymi liczbami strażnik sprawdza jeszcze raz, zanim trafi do nauczyciela.
 * Losowanie jest powtarzalne: to samo zadanie i ten sam numer losowania dają tę samą wersję.
 */
import { plNumber } from "../animation/checks";
import { parseExpr } from "../animation/expr";
import { joinThousands, locateMath, type MathSpot } from "../animation/quizmath";
import type { TaskDraft, TaskVariant } from "../types";
import { afterAnswerLetter, answerIndex, filledOptions, LETTERS, withAnswerLetter } from "./draft";
import { checkTask } from "./guard";

export type MadeVariant = Pick<TaskVariant, "draft" | "how" | "note">;

/** Dlaczego logika zostawiła w grupie B to samo zadanie. */
export const SAME_NOTE = {
  kind: "Aplikacja nie umie zmienić tego zadania tak, żeby być pewną klucza, więc w grupie B jest to samo zadanie. Możesz wpisać własną wersję.",
  noMath:
    "W treści nie ma rachunku ani równania, które aplikacja umie policzyć, więc w grupie B jest to samo zadanie. Możesz wpisać własną wersję.",
  otherNumbers:
    "W treści są liczby poza samym działaniem, więc aplikacja nie wie, które zmienić. W grupie B jest to samo zadanie. Możesz wpisać własną wersję.",
  keyMismatch:
    "Klucz grupy A nie zgadza się z rachunkiem z treści, więc aplikacja nie liczy na nim wersji B. Popraw klucz, a wersja B powstanie sama.",
  keyUnclear:
    "Klucz grupy A nie podaje jednej liczby, więc aplikacja nie umie zapisać klucza dla nowych liczb. W grupie B jest to samo zadanie.",
  noNiceNumbers: "Aplikacja nie znalazła innych liczb, które dają równie prosty wynik, więc w grupie B jest to samo zadanie.",
  crossRefs:
    "Odpowiedzi odwołują się do siebie nawzajem (np. „żadna z powyższych”), więc aplikacja ich nie przestawia. W grupie B jest to samo zadanie.",
  noKey: "Klucz nie wskazuje żadnej z odpowiedzi, więc aplikacja ich nie przestawia. W grupie B jest to samo zadanie.",
} as const;

const same = (a: TaskDraft, note: string): MadeVariant => ({ draft: a, how: "same", note });

// ---------- Powtarzalne losowanie ----------

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Generator liczb z [0, 1) o stałym ziarnie (mulberry32). */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Next = () => number;
const pick = <T,>(list: T[], next: Next): T => list[Math.floor(next() * list.length)];

// ---------- Liczby w treści ----------

interface Token {
  start: number;
  end: number;
  text: string;
  value: number;
  decimals: number;
  /** Wykładnik potęgi („^2”) zostaje bez zmian: zmieniłby rodzaj zadania. */
  fixed: boolean;
}

function numberTokens(text: string): Token[] {
  return [...text.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => ({
    start: m.index,
    end: m.index + m[0].length,
    text: m[0],
    value: Number(m[0].replace(",", ".")),
    decimals: m[0].split(/[.,]/)[1]?.length ?? 0,
    fixed: /\^\s*$/.test(text.slice(0, m.index)),
  }));
}

/** Ile cyfr po przecinku ma liczba (najwyżej 4). Infinity: nie da się jej tak zapisać, np. 1/3. */
function decimalsOf(x: number): number {
  for (let d = 0; d <= 4; d++) {
    const scaled = x * 10 ** d;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9 * Math.max(1, Math.abs(scaled))) return d;
  }
  return Infinity;
}

/**
 * Liczby, którymi można zastąpić daną liczbę: podobnej wielkości, z tą samą liczbą cyfr
 * i tak samo „okrągłe” (150 → 120, 25 → 35, 7 → 9). Zero zostaje zerem.
 */
function candidates(t: Token, max = Infinity): number[] {
  const scale = 10 ** t.decimals;
  const n = Math.round(t.value * scale);
  if (n === 0 || /^0\d/.test(t.text)) return [];
  const whole = t.decimals === 0;
  // Krok liczymy na cyfrach, więc 2,5 zmienia się w 1,5 albo 3,5, a nie w 3,3.
  let step = n >= 10 && n % 10 === 0 ? 10 : n >= 10 && n % 5 === 0 ? 5 : 1;
  // Okrągłe zostają okrągłe: 300 → 500, 12 000 → 15 000, a nie 11 300.
  while (step >= 10 && n % (step * 10) === 0 && n >= step * 20) step *= 10;
  const spread = Math.max(2 * step, Math.round((n * 0.5) / step) * step);
  const digits = String(n).length;
  const lo = Math.max(step === 1 ? 2 : step, 10 ** (digits - 1), n - spread);
  const hi = Math.min(10 ** digits - 1, n + spread, max * scale);
  const out: number[] = [];
  for (let c = Math.ceil(lo / step) * step; c <= hi; c += step) {
    if (c === n) continue;
    if (!whole && c % 10 === 0) continue; // „2,0” wyglądałoby jak pomyłka
    out.push(c / scale);
  }
  return out;
}

const formatLike = (t: Token, value: number) => value.toFixed(t.decimals).replace(".", t.text.includes(",") ? "," : ".");

/** To, co stoi po obu stronach znaku dzielenia: liczba albo nawias, np. „12” albo „(12 + 8)”. */
const OPERAND = String.raw`(\([^()]*\)|\d+(?:[.,]\d+)?)`;
const DIVISION = new RegExp(String.raw`${OPERAND}\s*[:÷/]\s*(?=${OPERAND})`, "g");

function valueOf(text: string): number {
  const parsed = parseExpr(text);
  return parsed.ok ? parsed.fn(0) : NaN;
}

/** Dzielenia zapisane wprost („12 : 4”, „(12 + 8) : 4”): czy wychodzą bez reszty. */
function exactDivisions(text: string): boolean[] {
  return [...text.matchAll(DIVISION)].map((m) => {
    const a = valueOf(m[1]);
    const b = valueOf(m[2]);
    return Number.isFinite(a) && Number.isFinite(b) && b !== 0 && decimalsOf(a / b) === 0;
  });
}

interface Renumbered {
  content: string;
  spot: MathSpot;
}

/**
 * Losuje nowe liczby w działaniu. Wynik ma być tak samo „prosty” jak w grupie A: ten sam znak,
 * nie więcej cyfr po przecinku, podobna wielkość, dzielenia nadal bez reszty i inna wartość niż w A.
 * Zwraca null, gdy to losowanie się nie udało (wołający próbuje ponownie).
 */
function renumber(content: string, spot: MathSpot, tokens: Token[], next: Next): Renumbered | null {
  let out = content;
  let changed = false;
  for (const t of [...tokens].reverse()) {
    if (t.fixed) continue;
    const options = candidates(t, spot.kind === "percent" && t === tokens[0] ? 100 : Infinity);
    if (options.length === 0) continue;
    const value = pick(options, next);
    out = out.slice(0, t.start) + formatLike(t, value) + out.slice(t.end);
    changed = true;
  }
  if (!changed) return null;
  const now = locateMath(out);
  if (!now || now.kind !== spot.kind) return null;
  const before = spot.expected.value;
  const after = now.expected.value;
  if (!Number.isFinite(after) || Math.sign(after) !== Math.sign(before)) return null;
  if (Math.abs(after - before) < 1e-9) return null;
  if (decimalsOf(after) > decimalsOf(before)) return null;
  if (Math.abs(after) > Math.abs(before) * 3 + 10) return null;
  const wasExact = exactDivisions(content.slice(spot.start, spot.end));
  const isExact = exactDivisions(out.slice(now.start, now.end));
  if (wasExact.length !== isExact.length || wasExact.some((exact, i) => exact && !isExact[i])) return null;
  return { content: out, spot: now };
}

const ATTEMPTS = 300;

/** Zadanie z liczbami bez spacji w środku: na takim logika liczy i losuje. */
const joined = (a: TaskDraft): TaskDraft => ({
  ...a,
  content: joinThousands(a.content),
  answer: joinThousands(a.answer),
  ...(a.options ? { options: a.options.map(joinThousands) } : {}),
});

/** Gdy grupa A pisze „12 000”, grupa B też ma spację w dużych liczbach (twardą, żeby liczba się nie łamała). */
function groupedLike(a: TaskDraft, b: TaskDraft): TaskDraft {
  const plain = joined(a);
  if (plain.content === a.content && plain.answer === a.answer && !a.options?.some((o, i) => o !== plain.options![i])) return b;
  const group = (t: string) => t.replace(/(?<![\d.,])\d{4,}(?!\d)/g, (n) => n.replace(/\B(?=(?:\d{3})+$)/g, "\u00a0"));
  return { ...b, content: group(b.content), answer: group(b.answer), ...(b.options ? { options: b.options.map(group) } : {}) };
}

/** Strażnik potwierdził klucz („ok”) i nie ma żadnego problemu. */
function keyConfirmed(d: TaskDraft): boolean {
  const checks = checkTask(d);
  return checks.some((c) => c.status === "ok") && !checks.some((c) => c.status === "problem");
}

/** Liczby w działaniu, które wolno zmienić, albo powód, dla którego logika zostawia zadanie. */
function changeable(a: TaskDraft): { spot: MathSpot; tokens: Token[] } | string {
  const spot = locateMath(a.content);
  if (!spot) return SAME_NOTE.noMath;
  const all = numberTokens(a.content);
  if (all.some((t) => t.start < spot.start || t.end > spot.end)) return SAME_NOTE.otherNumbers;
  if (decimalsOf(spot.expected.value) === Infinity) return SAME_NOTE.noNiceNumbers;
  return { spot, tokens: all };
}

// ---------- Zadanie obliczeniowe ----------

/** Klucz grupy A zapisany dla nowego wyniku: „x = 4” → „x = 6”, „24 cm²” → „30 cm²”. */
function rekey(answer: string, spot: MathSpot): string | null {
  const eq = answer.lastIndexOf("=");
  const head = eq >= 0 ? answer.slice(0, eq + 1) : "";
  const tail = eq >= 0 ? answer.slice(eq + 1) : answer;
  // Klucz powtarza działanie z treści („3 · 4 + 2 = 14”): stare liczby trzeba wymienić w całości.
  if (/\d/.test(head)) return spot.expected.calc;
  const m = /[-−]?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?/.exec(tail);
  if (!m) return null;
  return head + tail.slice(0, m.index) + plNumber(spot.expected.value) + tail.slice(m.index + m[0].length);
}

function computationVariant(original: TaskDraft, next: Next): MadeVariant {
  const a = joined(original);
  const found = changeable(a);
  if (typeof found === "string") return same(original, found);
  if (!keyConfirmed(a)) {
    const problem = checkTask(a).some((c) => c.status === "problem");
    return same(original, problem ? SAME_NOTE.keyMismatch : SAME_NOTE.keyUnclear);
  }
  for (let i = 0; i < ATTEMPTS; i++) {
    const made = renumber(a.content, found.spot, found.tokens, next);
    if (!made) continue;
    const answer = rekey(a.answer, made.spot);
    if (answer === null) return same(original, SAME_NOTE.keyUnclear);
    const draft: TaskDraft = { ...a, content: made.content, answer };
    if (!keyConfirmed(draft)) continue;
    return {
      draft: groupedLike(original, draft),
      how: "numbers",
      note: `Aplikacja zmieniła liczby i sama policzyła klucz: ${made.spot.expected.calc}.`,
    };
  }
  return same(original, SAME_NOTE.noNiceNumbers);
}

// ---------- Zadanie zamknięte ----------

/** Odpowiedź, która jest samą liczbą: „4”, „x = 4”, „−0,5”. */
const NUMERIC_OPTION = /^(x\s*=\s*)?([-−]?\d+(?:[.,]\d+)?)\.?$/i;

/** Odpowiedzi, które odwołują się do innych odpowiedzi albo do ich kolejności. */
const CROSS_REFS = /powyższ|poniższ|pozostał|wszystkie odpowiedzi|żadna z|żadne z|obie odpowiedzi|odpowied[zź]\w*\s+[a-h]\b/i;
const LETTER_REFS = /\b[A-H]\s+(?:i|oraz|lub|albo)\s+[A-H]\b/;

/**
 * Losowa kolejność 0..n−1, w której poprawna odpowiedź trafia pod inną literę niż w grupie A.
 * Bez tego sąsiad z drugiej grupy mógłby przepisać samą literę.
 */
function shuffled(n: number, correct: number, next: Next): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let attempt = 0; attempt < 20; attempt++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order[correct] !== correct) return order;
  }
  // Losowanie 20 razy zostawiło poprawną odpowiedź na miejscu: przestawiamy ją z sąsiednią.
  const at = order.indexOf(correct);
  const other = (at + 1) % n;
  [order[at], order[other]] = [order[other], order[at]];
  return order;
}

/** Odpowiedzi w nowej kolejności i klucz z literą, pod którą trafiła poprawna odpowiedź. */
function reorder(a: TaskDraft, options: string[], correct: number, next: Next): Pick<TaskDraft, "options" | "answer"> | null {
  const order = shuffled(options.length, correct, next);
  const answer = withAnswerLetter(a.answer, order.indexOf(correct));
  return answer === null ? null : { options: order.map((i) => options[i]), answer };
}

/** Zadanie zamknięte z rachunkiem i liczbowymi odpowiedziami: nowe liczby w treści i w odpowiedziach. */
function closedNumbersVariant(original: TaskDraft, correct: number, next: Next): MadeVariant | null {
  const a = joined(original);
  const options = filledOptions(a);
  const found = changeable(a);
  if (typeof found === "string" || !keyConfirmed(a)) return null;
  const parsed = options.map((o) => NUMERIC_OPTION.exec(o));
  if (parsed.some((m) => !m)) return null;
  const prefixes = parsed.map((m) => m![1] ?? "");
  const values = parsed.map((m) => Number(m![2].replace("−", "-").replace(",", ".")));
  const maxDecimals = Math.max(...values.map(decimalsOf));
  for (let i = 0; i < ATTEMPTS; i++) {
    const made = renumber(a.content, found.spot, found.tokens, next);
    if (!made) continue;
    // Błędne odpowiedzi zostają tak samo daleko od poprawnej jak w grupie A.
    const shift = made.spot.expected.value - found.spot.expected.value;
    const moved = values.map((v) => v + shift);
    if (moved.some((v) => decimalsOf(v) > maxDecimals)) continue;
    if (values.every((v) => v >= 0) && moved.some((v) => v < 0)) continue;
    const texts = moved.map((v, k) => prefixes[k] + plNumber(v));
    const placed = reorder(a, texts, correct, next);
    if (!placed) return null;
    // Klucz „B. 14” ma w sobie starą liczbę: zostaje sama litera, a treść odpowiedzi dokłada wydruk klucza.
    if (/\d/.test(afterAnswerLetter(a.answer))) placed.answer = LETTERS[answerIndex(placed.answer)!];
    const draft: TaskDraft = { ...a, content: made.content, ...placed };
    if (!keyConfirmed(draft)) continue;
    return {
      draft: groupedLike(original, draft),
      how: "numbers",
      note: `Aplikacja zmieniła liczby i sama policzyła klucz: ${made.spot.expected.calc}. Błędne odpowiedzi przesunęła o tyle samo i przestawiła kolejność.`,
    };
  }
  return null;
}

function closedVariant(a: TaskDraft, next: Next): MadeVariant {
  // Tak samo jak na kartce: puste pola nie liczą się do liter.
  const options = filledOptions(a);
  const correct = answerIndex(a.answer);
  if (options.length < 2 || correct === null || correct >= options.length) return same(a, SAME_NOTE.noKey);
  if (options.some((o) => CROSS_REFS.test(o) || LETTER_REFS.test(o))) return same(a, SAME_NOTE.crossRefs);
  const numbers = closedNumbersVariant(a, correct, next);
  if (numbers) return numbers;
  const placed = reorder(a, options, correct, next);
  if (!placed) return same(a, SAME_NOTE.noKey);
  return {
    draft: { ...a, ...placed },
    how: "options",
    note: "Te same odpowiedzi w innej kolejności. Poprawna jest pod inną literą niż w grupie A.",
  };
}

/**
 * Wersja zadania dla grupy B. `seed` to stały identyfikator zadania, `roll` numer losowania
 * (nauczyciel może poprosić o inne liczby). Punkty i typ zadania zawsze zostają jak w grupie A.
 */
export function makeVariant(a: TaskDraft, seed: string, roll = 0): MadeVariant {
  const next = random(hash(`${seed}#${roll}`));
  if (a.type === "obliczeniowe") return computationVariant(a, next);
  if (a.type === "zamkniete") return closedVariant(a, next);
  return same(a, SAME_NOTE.kind);
}
