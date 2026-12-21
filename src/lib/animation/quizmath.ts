/**
 * Strażnik pytania (quizu): sprawdza, czy zaznaczona odpowiedź zgadza się z rachunkiem
 * albo z rozwiązaniem równania, które stoi w treści pytania. Niczego nie zmienia.
 * Gdy w pytaniu nie ma ani rachunku, ani równania, mówi tylko, że sprawdzić tego nie umie.
 */

import { parseExpr } from "./expr";
import { plNumber, type Check } from "./checks";
import { LETTERS } from "./scene";

/**
 * Spacje w dużych liczbach („12 000 zł”, „1 250 000”) usuwamy przed liczeniem. Bez tego „5% z 12 000”
 * to dla rachunku „5% z 12”, a dobry klucz wyglądałby na zły.
 */
export const joinThousands = (text: string) => text.replace(/(?<![\d.,])\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?!\d)/g, (n) => n.replace(/\D/g, ""));

/** Tolerancja porównania liczb (względna, gdy liczby są duże). */
const TOL = 1e-9;

const same = (a: number, b: number) => Math.abs(a - b) <= TOL * Math.max(1, Math.abs(a), Math.abs(b));

/** Litera odpowiedzi: 0 to A. */
const letter = (i: number) => (i < LETTERS.length ? LETTERS[i] : String(i + 1));

/** Tekst odpowiedzi do porównania: bez nadmiaru spacji, bez wielkich liter i kropki na końcu. */
const plain = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "").trim();

/**
 * Odczytuje odpowiedź jako liczbę: „4”, „x = 4”, „−3”, „0,75”, „1/2”, „3 · 4”.
 * Każdy inny zapis to nie liczba (null).
 */
function readNumber(text: string): number | null {
  const s = joinThousands(text)
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^x\s*=\s*/i, "")
    .replace(/\.$/, "")
    .replace(/−/g, "-");
  if (!/^[-+]?\d+(?:[.,]\d+)?(?: ?[\/:÷·×*] ?\d+(?:[.,]\d+)?)?$/.test(s)) return null;
  const r = parseExpr(s);
  if (!r.ok) return null;
  const v = r.fn(0);
  return Number.isFinite(v) ? v : null;
}

/** Dwie odpowiedzi są takie same: liczby porównujemy co do wartości, tekst po uproszczeniu. */
function sameOption(a: string, b: string): boolean {
  const na = readNumber(a);
  const nb = readNumber(b);
  if (na !== null && nb !== null) return same(na, nb);
  return plain(a) === plain(b);
}

/** Odpowiedzi powtórzone: każda późniejsza, która jest taka sama jak wcześniejsza, to problem. */
export function checkDuplicateOptions(options: string[]): Check[] {
  const out: Check[] = [];
  options.forEach((opt, j) => {
    const i = options.findIndex((other, k) => k < j && sameOption(other, opt));
    if (i >= 0) {
      out.push({
        status: "problem",
        ref: `option:${j}`,
        message: `Odpowiedzi ${letter(i)} i ${letter(j)} są takie same („${options[i].trim()}”).`,
      });
    }
  });
  return out;
}

/** Wynik, który strażnik policzył z treści pytania. */
export interface Expected {
  /** Poprawny wynik albo rozwiązanie równania. */
  value: number;
  /** Wynik dla nauczyciela: „14” albo „x = 4”. */
  result: string;
  /** Zapis do komunikatu: „3 · 4 + 2 = 14” albo „x = 4”. */
  calc: string;
  /** Czy to równanie (true), czy rachunek (false). */
  equation: boolean;
}

/** Miejsce w treści, w którym stoi rachunek albo równanie, razem z policzonym wynikiem. */
export interface MathSpot {
  kind: "equation" | "percent" | "arithmetic";
  /** Początek i koniec fragmentu w treści (koniec nie wchodzi do fragmentu). */
  start: number;
  end: number;
  expected: Expected;
}

/** Znaki na początku fragmentu, które są interpunkcją zdania, a nie częścią działania. */
const LEADING_JUNK = /^[\s:·×*\/÷+.,^]+/;

/** Lewa strona równania tuż przed znakiem „=” (tylko znaki matematyczne i x). */
const LEFT_SIDE = /([\dx²³^()+\-−·×*\/:÷.,\s]*[\dx)²³])\s*$/;
/** Prawa strona równania tuż po znaku „=”. */
const RIGHT_SIDE = /^\s*([\dx²³^()+\-−·×*\/:÷.,\s]*[\dx)²³])/;

/** Równanie liniowe z treści, np. „2x + 3 = 11”: zwraca rozwiązanie i miejsce w treści albo null. */
function linearEquation(question: string): MathSpot | null {
  const at = question.indexOf("=");
  if (at < 0) return null;
  const left = LEFT_SIDE.exec(question.slice(0, at));
  const right = RIGHT_SIDE.exec(question.slice(at + 1));
  if (!left || !right) return null;
  // Dwukropek albo kropka ze zdania („Rozwiąż równanie: 3x − 5 = 10”) nie należą do równania.
  const ls = left[1].replace(LEADING_JUNK, "");
  const rs = right[1].trim();
  if (!ls.includes("x") && !rs.includes("x")) return null;
  const L = parseExpr(ls);
  const R = parseExpr(rs);
  if (!L.ok || !R.ok) return null;
  const lf = L.fn;
  const rf = R.fn;
  const f = (x: number) => lf(x) - rf(x);
  // Funkcja jest liniowa, gdy kilka punktów leży na jednej prostej.
  const f0 = f(0);
  const slope = f(1) - f0;
  const d2 = f(2) - f(1);
  const d3 = (f(-3.5) - f0) / -3.5;
  if ([f0, slope, d2, d3].some((v) => !Number.isFinite(v))) return null;
  if (same(slope, 0)) return null;
  if (!same(d2, slope) || !same(d3, slope)) return null;
  const sol = -f0 / slope;
  if (!Number.isFinite(sol)) return null;
  const result = `x = ${plNumber(sol)}`;
  return {
    kind: "equation",
    start: left.index + left[1].length - ls.length,
    end: at + 1 + right[0].length,
    expected: { value: sol, result, calc: result, equation: true },
  };
}

/** Procent z liczby, np. „20% z 50”. Przy „5% z 2 mln” wynik zależy od zapisu klucza, więc nie liczymy. */
const PERCENT = /(\d+(?:[.,]\d+)?)\s*%\s*z\s*(\d+(?:[.,]\d+)?)(?![\d.,]*\d)(?!\s*(?:tys|mln|mld|bln|milion|miliard|bilion))/i;
/** Najdłuższe ciągi znaków, które mogą być częścią działania. */
const MATH_RUN = /[\d\s,.+\-−·×*\/:÷^²³()√%]+/g;
/** Ciąg zawiera działanie między dwiema liczbami, np. „3 · 4” albo „2³ − 5”. */
const BINARY = /[\d²³)%]\s*[+\-−·×*\/:÷^]\s*[-−+(√]*\s*[\d(√]/;

/**
 * Zapis, który wygląda na działanie, a zwykle nim nie jest: zakres lat „1914-1918” (łącznik bez spacji)
 * albo godzina „12:30”. Lepiej nic nie sprawdzić niż zgłosić fałszywy błąd.
 */
const LOOKS_LIKE_RANGE = /\d[-–]\d|(^|[^\d])\d{1,2}:\d{2}(?!\d)/;

/** Sam ułamek mniejszy od jedności to część całości („2/3 posłów”, „3/4 godziny”), a nie działanie do policzenia. */
const isShare = (s: string) => {
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(s);
  return !!m && Number(m[1]) < Number(m[2]);
};

/** Obcina z ciągu dwukropek z zdania („Oblicz: 12 : 4”) i znak równości lub pytajnik na końcu. */
const cleanRun = (s: string) => s.trim().replace(LEADING_JUNK, "").replace(/[\s.,:=?]+$/, "");

/** Rachunek z treści pytania, np. „3 · 4 + 2” albo „20% z 50”: zwraca wynik i miejsce w treści albo null. */
function arithmetic(question: string): MathSpot | null {
  const pct = PERCENT.exec(question);
  if (pct) {
    const value = (Number(pct[1].replace(",", ".")) / 100) * Number(pct[2].replace(",", "."));
    const result = plNumber(value);
    return {
      kind: "percent",
      start: pct.index,
      end: pct.index + pct[0].length,
      expected: { value, result, calc: `${pct[0]} = ${result}`, equation: false },
    };
  }
  const runs = [...question.matchAll(MATH_RUN)]
    .map((m) => {
      const text = cleanRun(m[0]);
      return { text, start: m.index + m[0].indexOf(text) };
    })
    .filter((c) => BINARY.test(c.text) && !LOOKS_LIKE_RANGE.test(c.text) && !isShare(c.text))
    .sort((a, b) => b.text.length - a.text.length);
  for (const run of runs) {
    const r = parseExpr(run.text);
    if (!r.ok) continue;
    const value = r.fn(0);
    if (!Number.isFinite(value)) continue;
    const result = plNumber(value);
    const shown = run.text.replace(/\*/g, "·").replace(/-/g, "−");
    return {
      kind: "arithmetic",
      start: run.start,
      end: run.start + run.text.length,
      expected: { value, result, calc: `${shown} = ${result}`, equation: false },
    };
  }
  return null;
}

/** Rachunek albo równanie liniowe w treści zadania, razem z miejscem, w którym stoi. Null, gdy nie ma czego liczyć. */
export function locateMath(question: string): MathSpot | null {
  return linearEquation(question) ?? arithmetic(question);
}

/** Wynik z treści zadania: rozwiązanie równania liniowego albo wartość rachunku. Null, gdy nie ma czego liczyć. */
export function expectedFromQuestion(question: string): Expected | null {
  return locateMath(joinThousands(question))?.expected ?? null;
}

/** Liczba z jednostką: „600 zł”, „24 cm²”, „15 osób”. */
const WITH_UNIT = /^(.*\d)\s*(\p{L}[\p{L}²³/.\s]*)$/u;

/** Odpowiedzi bez wspólnej jednostki: „600 zł”, „60 zł” → „600”, „60”. Gdy jednostki są różne, zostają. */
function withoutUnit(options: string[]): string[] {
  const parts = options.map((o) => WITH_UNIT.exec(o.trim().replace(/\.$/, "")));
  const unit = parts[0]?.[2].trim();
  return unit && parts.every((m) => m?.[2].trim() === unit) ? parts.map((m) => m![1]) : options;
}

/** Porównuje odpowiedzi z wynikiem i mówi, która jest zaznaczona dobrze. */
function compareOptions(options: string[], marked: number, exp: Expected): Check {
  const bare = withoutUnit(options);
  const numbers = bare.map(readNumber);
  if (numbers.some((n) => n === null)) {
    return {
      status: "unverified",
      ref: "answer",
      message: `Pytanie to ${exp.equation ? "równanie" : "rachunek"} (wynik: ${exp.result}), ale odpowiedzi nie są liczbami, więc aplikacja ich nie porównała.`,
    };
  }
  const right = options
    .map((_, i) => i)
    .filter((i) => {
      const n = numbers[i];
      return n !== null && same(n, exp.value);
    });
  const L = letter(marked);
  if (right.length === 0 && bare !== options) {
    // Jednostka mogła się zmienić po drodze („3 · 20 minut” to „1 godzina”), więc to nie dowód błędu.
    return { status: "unverified", ref: "answer", message: `Z treści wychodzi ${exp.calc}, a takiej liczby nie ma w odpowiedziach. Sprawdź jednostki.` };
  }
  if (right.length === 0) {
    return { status: "problem", ref: "answer", message: `Żadna odpowiedź nie jest poprawna: ${exp.calc}.` };
  }
  if (right.length > 1) {
    const names = right.map(letter);
    const list =
      names.length === 2 ? `${names[0]} i ${names[1]}` : `${names.slice(0, -1).join(", ")} i ${names[names.length - 1]}`;
    const count = names.length === 2 ? "dwie" : String(names.length);
    const all = names.length === 2 ? "obie" : "wszystkie";
    return {
      status: "problem",
      ref: "answer",
      message: `Poprawne są aż ${count} odpowiedzi: ${list} (${all} to ${exp.result}).`,
    };
  }
  const only = right[0];
  if (only === marked) {
    const what = exp.equation ? "Rozwiązanie się zgadza" : "Rachunek się zgadza";
    return { status: "ok", ref: "answer", message: `${what}: ${exp.calc}, to odpowiedź ${L}.` };
  }
  return {
    status: "problem",
    ref: "answer",
    message: `Zaznaczona odpowiedź ${L} (${options[marked].trim()}) jest błędna: ${exp.calc}, czyli poprawna jest odpowiedź ${letter(only)}.`,
  };
}

/** Sprawdza pytanie quizowe: powtórzone odpowiedzi i poprawność zaznaczonej odpowiedzi. Niczego nie zmienia. */
export function checkQuiz(q: { question: string; options: string[]; answer: number }): Check[] {
  const out = checkDuplicateOptions(q.options);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
    out.push({
      status: "problem",
      ref: "answer",
      message: `Zaznaczona odpowiedź nie istnieje: pytanie ma ${q.options.length} odpowiedzi.`,
    });
    return out;
  }
  const expected = expectedFromQuestion(q.question);
  if (!expected) {
    out.push({
      status: "unverified",
      ref: "answer",
      message: `Aplikacja nie sprawdzi, czy odpowiedź ${letter(q.answer)} jest poprawna (to nie jest rachunek). Sprawdź to samodzielnie.`,
    });
    return out;
  }
  out.push(compareOptions(q.options, q.answer, expected));
  return out;
}
