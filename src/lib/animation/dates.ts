/**
 * Strażnik osi czasu: rozpoznaje daty zapisane po polsku i sprawdza, czy stoją w kolejności.
 * Nie zgaduje. Daty, których nie zna, zostawia nauczycielowi do sprawdzenia.
 *
 * Lata są liczone astronomicznie: 1 p.n.e. = 0, 490 p.n.e. = −489, więc sortowanie działa przez całą oś.
 */

import type { Check } from "./checks";
import type { TimelineEvent } from "./scene";

/** Przedział na osi lat: od (włącznie) do (wyłącznie). */
export interface DateRange {
  from: number;
  to: number;
}

/** Dni w miesiącach; luty ma 29 dni, żeby każdy dzień miał stałe miejsce w roku (366 dni). */
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DAYS_IN_YEAR = 366;
/** Ile dni roku minęło przed pierwszym dniem miesiąca. */
const MONTH_START = MONTH_DAYS.map((_, i) => MONTH_DAYS.slice(0, i).reduce((a, b) => a + b, 0));

const MONTH_NAMES = new Map<string, number>([
  ["styczeń", 1], ["stycznia", 1],
  ["luty", 2], ["lutego", 2],
  ["marzec", 3], ["marca", 3],
  ["kwiecień", 4], ["kwietnia", 4],
  ["maj", 5], ["maja", 5],
  ["czerwiec", 6], ["czerwca", 6],
  ["lipiec", 7], ["lipca", 7],
  ["sierpień", 8], ["sierpnia", 8],
  ["wrzesień", 9], ["września", 9],
  ["październik", 10], ["października", 10],
  ["listopad", 11], ["listopada", 11],
  ["grudzień", 12], ["grudnia", 12],
]);

/** Miesiące zapisane rzymskimi cyframi, np. „1 IX 1939”. */
const ROMAN_MONTHS = new Map<string, number>([
  ["i", 1], ["ii", 2], ["iii", 3], ["iv", 4], ["v", 5], ["vi", 6],
  ["vii", 7], ["viii", 8], ["ix", 9], ["x", 10], ["xi", 11], ["xii", 12],
]);

const ROMAN_VALUES: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };

/** Liczba rzymska (małymi literami) albo null, gdy to nie liczba rzymska. */
function fromRoman(s: string): number | null {
  if (!/^[ivxlcdm]+$/.test(s)) return null;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = ROMAN_VALUES[s.charAt(i)] ?? 0;
    const next = ROMAN_VALUES[s.charAt(i + 1)] ?? 0;
    total += cur < next ? -cur : cur;
  }
  return total > 0 ? total : null;
}

/** Rok astronomiczny: n p.n.e. to 1 − n. */
const astro = (n: number, bc: boolean) => (bc ? 1 - n : n);

/** Tekst po zdjęciu ery i sufiksu „r.”, plus informacja, czy to p.n.e. */
function normalise(text: string): { text: string; bc: boolean } {
  let s = text.trim().toLowerCase().replace(/\s+/g, " ");
  s = s.replace(/^(ok\.|około)\s*/, "").replace(/^w\s+/, "");
  let bc = false;
  const era = s.match(/^(.*\S)\s+(p\.n\.e\.|pne|przed naszą erą|n\.e\.|ne)$/);
  if (era) {
    s = era[1];
    bc = !(era[2] === "n.e." || era[2] === "ne");
  }
  s = s.replace(/\s+(r\.|r|roku)$/, "");
  return { text: s.trim(), bc };
}

/** Dzień w roku: od początku dnia do końca dnia, w ułamkach roku. */
function dayRange(year: number, month: number, day: number, bc: boolean): DateRange | null {
  if (month < 1 || month > 12 || day < 1 || day > MONTH_DAYS[month - 1]) return null;
  const from = astro(year, bc) + (MONTH_START[month - 1] + day - 1) / DAYS_IN_YEAR;
  return { from, to: from + 1 / DAYS_IN_YEAR };
}

/** Cały miesiąc: suma jego dni. */
function monthRange(year: number, month: number, bc: boolean): DateRange {
  const start = astro(year, bc) + MONTH_START[month - 1] / DAYS_IN_YEAR;
  return { from: start, to: start + MONTH_DAYS[month - 1] / DAYS_IN_YEAR };
}

/** Dzień: „15 lipca 1410”, „1 IX 1939”, „1.09.1939”. */
function parseDay(s: string, bc: boolean): DateRange | null {
  const numeric = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{1,4})$/);
  if (numeric) return dayRange(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]), bc);
  const named = s.match(/^(\d{1,2}) ([^\s\d]+) (\d{1,4})$/);
  if (!named) return null;
  const month = MONTH_NAMES.get(named[2]) ?? ROMAN_MONTHS.get(named[2]);
  if (month === undefined) return null;
  return dayRange(Number(named[3]), month, Number(named[1]), bc);
}

/** Miesiąc z rokiem: „lipiec 1410”, „lipca 1410”. */
function parseMonth(s: string, bc: boolean): DateRange | null {
  const m = s.match(/^([^\s\d]+) (\d{1,4})$/);
  if (!m) return null;
  const month = MONTH_NAMES.get(m[1]);
  return month === undefined ? null : monthRange(Number(m[2]), month, bc);
}

/** Wieki, połowy, przełomy, początek i koniec wieku, dziesięciolecia. */
function parseCentury(s: string, bc: boolean): DateRange | null {
  /** Wiek n: AD od (n−1)·100+1 do n·100+1; p.n.e. mirror, np. V w. p.n.e. = [−499, −399). */
  const block = (n: number): DateRange =>
    bc ? { from: 1 - 100 * n, to: 101 - 100 * n } : { from: (n - 1) * 100 + 1, to: n * 100 + 1 };

  const century = s.match(/^([ivxlcdm]+) (?:w\.?|wiek|wieku)$/);
  if (century) {
    const n = fromRoman(century[1]);
    return n === null ? null : block(n);
  }

  const half = s.match(/^(?:(i|ii)|(pierwsza|druga)) poł(?:\.|owa) ([ivxlcdm]+) (?:w\.?|wiek|wieku)$/);
  if (half) {
    const n = fromRoman(half[3]);
    if (n === null) return null;
    const b = block(n);
    const mid = b.from + 50;
    const second = half[1] === "ii" || half[2] === "druga";
    return second ? { from: mid, to: b.to } : { from: b.from, to: mid };
  }

  const turn = s.match(/^przełom ([ivxlcdm]+) i ([ivxlcdm]+) (?:w\.?|wiek|wieku)$/);
  if (turn) {
    const a = fromRoman(turn[1]);
    const b = fromRoman(turn[2]);
    if (a === null || b === null) return null;
    return { from: block(a).to - 10, to: block(b).from + 10 };
  }

  const part = s.match(/^(początek|koniec) ([ivxlcdm]+) (?:w\.?|wiek|wieku)$/);
  if (part) {
    const n = fromRoman(part[2]);
    if (n === null) return null;
    const b = block(n);
    return part[1] === "początek" ? { from: b.from, to: b.from + 20 } : { from: b.to - 20, to: b.to };
  }

  const decade = s.match(/^lata (\d{1,2})\. ([ivxlcdm]+) (?:w\.?|wiek|wieku)$/);
  if (decade && !bc) {
    const d = Number(decade[1]);
    const n = fromRoman(decade[2]);
    if (n === null || d % 10 !== 0 || d > 90) return null;
    const from = block(n).from - 1 + d;
    return { from, to: from + 10 };
  }

  return null;
}

/** Pojedynczy rok („1410”) albo zakres lat („1914–1918”, „1500–1450”). */
function parseYears(s: string, bc: boolean): DateRange | null {
  const single = s.match(/^(\d{1,4})$/);
  if (single) {
    const y = astro(Number(single[1]), bc);
    return { from: y, to: y + 1 };
  }
  const range = s.match(/^(\d{1,4})\s*[-–]\s*(\d{1,4})$/);
  if (range) {
    // Skrót „1939–45” to 1939–1945: brakujące cyfry bierzemy z pierwszego roku.
    const [first, second] = [range[1], range[2]];
    let end = Number(second);
    if (!bc && second.length < first.length) {
      const step = 10 ** second.length;
      end = Math.floor(Number(first) / step) * step + end;
      if (end < Number(first)) end += step; // „1998–02” to 1998–2002
    }
    const a = astro(Number(first), bc);
    const b = astro(end, bc);
    return { from: Math.min(a, b), to: Math.max(a, b) + 1 };
  }
  return null;
}

/**
 * Zamienia zapis daty na przedział na osi lat. Zwraca null, gdy daty nie rozpoznaje.
 * Obsługuje: lata, ery (p.n.e., n.e.), zakresy lat, wieki rzymskie, połowy, przełomy,
 * początek/koniec wieku, lata 20. XX w., dni i miesiące.
 */
export function dateKey(text: string): DateRange | null {
  const { text: s, bc } = normalise(text);
  if (!s) return null;
  return parseDay(s, bc) ?? parseMonth(s, bc) ?? parseCentury(s, bc) ?? parseYears(s, bc);
}

/**
 * Sprawdza kolejność dat na osi czasu. Porównuje każdą rozpoznaną datę z poprzednią rozpoznaną.
 * Niczego nie zmienia, tylko zwraca wyniki sprawdzenia.
 */
export function checkChronology(events: TimelineEvent[]): Check[] {
  const known: { index: number; text: string; range: DateRange }[] = [];
  const unknown: string[] = [];
  events.forEach((event, index) => {
    const text = event.date.trim();
    const range = dateKey(text);
    if (range) known.push({ index, text, range });
    else unknown.push(text || "(brak)");
  });

  const checks: Check[] = [];
  let problem = false;
  let overlap = false;

  for (let k = 1; k < known.length; k++) {
    const prev = known[k - 1];
    const cur = known[k];
    if (cur.range.from >= prev.range.from) continue;

    const ref = `date:${cur.index}`;
    const later = cur.index + 1;
    const earlier = prev.index + 1;
    if (cur.range.to <= prev.range.from) {
      problem = true;
      checks.push({
        status: "problem",
        ref,
        message: `Data ${later}. wydarzenia (${cur.text}) jest wcześniejsza niż data ${earlier}. wydarzenia (${prev.text}), a na osi stoi dalej.`,
      });
    } else {
      overlap = true;
      checks.push({
        status: "unverified",
        ref,
        message: `Daty ${earlier}. i ${later}. wydarzenia nachodzą na siebie (${prev.text} i ${cur.text}), więc ich kolejności nie da się ocenić.`,
      });
    }
  }

  if (unknown.length === 1) {
    checks.push({
      status: "unverified",
      ref: "scene",
      message: `Aplikacja nie rozpoznała daty: „${unknown[0]}”. Jej miejsce sprawdź samodzielnie.`,
    });
  } else if (unknown.length > 1) {
    checks.push({
      status: "unverified",
      ref: "scene",
      message: `Aplikacja nie rozpoznała dat: ${unknown.map((t) => `„${t}”`).join(", ")}. Ich kolejność sprawdź samodzielnie.`,
    });
  }

  if (!problem && !overlap && known.length >= 2) {
    const total = events.length;
    checks.push({
      status: "ok",
      ref: "scene",
      message:
        known.length === total
          ? `Daty są w kolejności od najwcześniejszej (sprawdzone wszystkie: ${total}).`
          : `Daty są w kolejności od najwcześniejszej (sprawdzone: ${known.length} z ${total}).`,
    });
  }

  return checks;
}
