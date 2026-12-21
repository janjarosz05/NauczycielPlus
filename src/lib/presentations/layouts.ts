/**
 * Układy slajdu: oś czasu, schemat, porównanie, cytat ze źródła, pytanie do klasy i zwykłe punkty.
 *
 * Treść slajdu to zawsze zwykłe linie tekstu (SlideDraft.bullets), a układ mówi, jak je czytać:
 *
 *   os-czasu     „1569 | Unia lubelska”                  data | wydarzenie
 *   schemat      „Słaba władza króla”                    kolejne ogniwa: przyczyna, skutek, dalszy skutek
 *   porownanie   „Szlachta | Mieszczanie”, potem wiersze pierwsza linia to nagłówki kolumn
 *   cytat        treść, „źródło: …”, pytanie do uczniów  dwie ostatnie linie są opcjonalne
 *   pytanie      pytanie, potem odpowiedzi               poprawna zaczyna się od „✓ ”; bez odpowiedzi: otwarte
 *
 * Dzięki temu slajd zapisany dawno temu, źle ułożony przez AI albo niedokończony nigdy się nie psuje:
 * gdy linii nie da się odczytać w danym układzie, readSlide pokazuje je jako zwykłe punkty.
 */
import type { TimelineEvent } from "../animation/scene";
import type { SlideDraft, SlideLayout } from "../types";

export interface LayoutInfo {
  layout: SlideLayout;
  /** Nazwa dla nauczyciela. */
  label: string;
  /** Do czego się nadaje, jedno zdanie. */
  hint: string;
}

export const LAYOUTS: readonly LayoutInfo[] = [
  { layout: "punkty", label: "Punkty", hint: "Zwykła lista: definicje, cechy, podsumowanie." },
  { layout: "os-czasu", label: "Oś czasu", hint: "Daty i wydarzenia po kolei. Aplikacja sprawdza kolejność dat." },
  { layout: "schemat", label: "Przyczyna i skutek", hint: "Kolejne etapy połączone strzałkami: co z czego wynikło." },
  { layout: "porownanie", label: "Porównanie", hint: "Dwie kolumny obok siebie, wiersz po wierszu." },
  { layout: "cytat", label: "Cytat ze źródła", hint: "Fragment źródła, skąd pochodzi i pytanie do uczniów." },
  { layout: "pytanie", label: "Pytanie do klasy", hint: "Pytanie z odpowiedziami albo otwarte. Klucz trafia tylko do notatek." },
];

export const LAYOUT_IDS = LAYOUTS.map((l) => l.layout);
export const isSlideLayout = (v: unknown): v is SlideLayout => LAYOUT_IDS.includes(v as SlideLayout);
export const layoutInfo = (id: SlideLayout) => LAYOUTS.find((l) => l.layout === id) ?? LAYOUTS[0];

/** Ile elementów mieści się czytelnie na slajdzie widzianym z ostatniej ławki. */
export const SLIDE_LIMITS = { minChain: 2, maxChain: 6, maxRows: 6, minOptions: 2, maxOptions: 4 };

export const ANSWER_LETTERS = "ABCD";

/** Treść slajdu odczytana w jego układzie. */
export type SlideBody =
  | { layout: "punkty"; items: string[] }
  | { layout: "os-czasu"; events: TimelineEvent[] }
  | { layout: "schemat"; items: string[] }
  | { layout: "porownanie"; left: string; right: string; rows: [string, string][] }
  | { layout: "cytat"; quote: string; source: string; question: string }
  /** `answer`: indeks poprawnej odpowiedzi albo -1, gdy nie jest zaznaczona. */
  | { layout: "pytanie"; question: string; options: string[]; answer: number };

const CORRECT = /^[✓✔]\s*/;
const SOURCE = /^źródło\s*:\s*/i;

/** Dwie części linii rozdzielone pierwszą kreską „|”. Bez kreski druga część jest pusta. */
function pair(line: string): [string, string] {
  const k = line.indexOf("|");
  return k < 0 ? [line.trim(), ""] : [line.slice(0, k).trim(), line.slice(k + 1).trim()];
}

const cleanLines = (lines: string[]) => lines.map((l) => l.trim()).filter(Boolean);

/** Układy, w których „|” rozdziela kolumny. W pozostałych kreska jest zwykłym znakiem, np. w „|x| > 2”. */
const COLUMNS: readonly SlideLayout[] = ["os-czasu", "porownanie"];

/** Linie zapisane w danym układzie jako zwykłe zdania: bez kresek kolumn i bez znaku „✓”. */
function asPoints(layout: SlideLayout, lines: string[]): string[] {
  const out = cleanLines(lines);
  if (COLUMNS.includes(layout)) return out.map((l) => pair(l).filter(Boolean).join(": ")).filter(Boolean);
  return layout === "pytanie" ? out.map((l) => l.replace(CORRECT, "")).filter(Boolean) : out;
}

/** Odczytuje linie w danym układzie. null: nie da się (za mało, za dużo albo brakuje kreski „|”). */
function readAs(layout: SlideLayout, lines: string[]): SlideBody | null {
  const L = SLIDE_LIMITS;
  switch (layout) {
    case "os-czasu": {
      const events = lines.map((l) => pair(l)).map(([date, label]) => ({ date, label }));
      const ok = events.length >= L.minChain && events.length <= L.maxChain && events.every((e) => e.date && e.label);
      return ok ? { layout, events } : null;
    }
    case "schemat": {
      return lines.length >= L.minChain && lines.length <= L.maxChain ? { layout, items: lines } : null;
    }
    case "porownanie": {
      if (lines.length < 2 || lines.length > L.maxRows + 1 || !lines.every((l) => l.includes("|"))) return null;
      const [[left, right], ...rows] = lines.map(pair);
      return left && right ? { layout, left, right, rows } : null;
    }
    case "cytat": {
      const at = lines.findIndex((l) => SOURCE.test(l));
      const quote = at < 0 ? lines[0] : lines.slice(0, at).join(" ");
      if (!quote) return null;
      const rest = lines.slice(at < 0 ? 1 : at + 1);
      return { layout, quote, source: at < 0 ? "" : lines[at].replace(SOURCE, ""), question: rest.join(" ") };
    }
    case "pytanie": {
      const [question, ...options] = lines;
      if (!question || CORRECT.test(question) || options.length === 1 || options.length > L.maxOptions) return null;
      const plain = options.map((o) => o.replace(CORRECT, ""));
      return plain.every(Boolean) ? { layout, question, options: plain, answer: options.findIndex((o) => CORRECT.test(o)) } : null;
    }
    default:
      return { layout: "punkty", items: lines };
  }
}

/** Treść slajdu do narysowania. Gdy linii nie da się odczytać w wybranym układzie, wychodzą z nich zwykłe punkty. */
export function readSlide(d: Pick<SlideDraft, "bullets" | "layout">): SlideBody {
  const lines = cleanLines(d.bullets);
  const layout = d.layout ?? "punkty";
  return readAs(layout, lines) ?? { layout: "punkty", items: asPoints(layout, lines) };
}

/** Odwrotność readSlide: linie treści, które zapisujemy przy slajdzie. */
export function writeSlide(b: SlideBody): string[] {
  const one = (s: string) => s.replace(/\s+/g, " ").trim();
  /** Kreska rozdziela kolumny, więc wewnątrz tekstu zamieniamy ją na ukośnik. */
  const cell = (s: string) => one(s.replace(/\|/g, "/"));
  switch (b.layout) {
    case "punkty":
    case "schemat":
      return b.items.map(one).filter(Boolean);
    case "os-czasu":
      return b.events.filter((e) => e.date.trim() || e.label.trim()).map((e) => `${cell(e.date)} | ${cell(e.label)}`);
    case "porownanie":
      return [
        `${cell(b.left)} | ${cell(b.right)}`,
        ...b.rows.filter((r) => r[0].trim() || r[1].trim()).map((r) => `${cell(r[0])} | ${cell(r[1])}`),
      ];
    case "cytat":
      // Pytanie bez źródła musi zostać drugą linią, a cytat zawsze pierwszą.
      return [one(b.quote), b.source.trim() && `źródło: ${one(b.source)}`, one(b.question)].filter((l): l is string => !!l);
    case "pytanie":
      return [one(b.question), ...b.options.map((o, i) => ({ o: one(o), i })).filter((x) => x.o).map(({ o, i }) => (i === b.answer ? `✓ ${o}` : o))];
  }
}

/** „1569 – unia lubelska”, „1569: unia lubelska”, „W 1569 roku unia lubelska”: data z przodu, reszta to wydarzenie. */
function splitDate(line: string): TimelineEvent {
  const [date, label] = pair(line);
  if (date && label && /\d|wiek/i.test(date)) return { date, label };
  const m = /^(.{1,24}?)\s*(?::|\s[–—-])\s+(.+)$/.exec(line);
  if (m && /\d|wiek|w\./i.test(m[1])) return { date: m[1].trim(), label: m[2].trim() };
  const year = /^(?:w\s+)?(\d{3,4})(?:\s+(?:roku|r\.))?\s+(.+)$/i.exec(line);
  return year ? { date: year[1], label: year[2].trim() } : { date: "", label: line };
}

/**
 * Zmiana układu w edycji: przenosi to, co już jest napisane, żeby nauczyciel nie zaczynał od pustej strony.
 * Daje treść do dokończenia w formularzu, więc może mieć puste pola (np. wydarzenie bez daty).
 */
export function convertBody(b: SlideBody, to: SlideLayout): SlideBody {
  if (b.layout === to) return b;
  const lines = writeSlide(b);
  const plain = asPoints(b.layout, lines);
  switch (to) {
    case "os-czasu":
      return { layout: to, events: (COLUMNS.includes(b.layout) ? lines : plain).map(splitDate) };
    case "schemat":
      return { layout: to, items: plain };
    case "porownanie":
      return { layout: to, left: "", right: "", rows: COLUMNS.includes(b.layout) ? lines.map(pair) : plain.map((l) => [l, ""]) };
    case "cytat":
      return { layout: to, quote: plain[0] ?? "", source: "", question: plain.slice(1).join(" ") };
    case "pytanie":
      return { layout: to, question: plain[0] ?? "", options: plain.slice(1), answer: -1 };
    default:
      return { layout: "punkty", items: plain };
  }
}

/** Czego brakuje, żeby slajd dał się pokazać w wybranym układzie. Pusty tekst: niczego. */
export function missingFor(b: SlideBody): string {
  const L = SLIDE_LIMITS;
  switch (b.layout) {
    case "os-czasu": {
      const events = b.events.filter((e) => e.date.trim() || e.label.trim());
      if (events.some((e) => !e.date.trim() || !e.label.trim())) return "Każde wydarzenie potrzebuje daty i opisu.";
      if (events.length < L.minChain) return "Oś czasu potrzebuje co najmniej dwóch wydarzeń.";
      return events.length > L.maxChain ? `Na osi mieści się najwyżej ${L.maxChain} wydarzeń.` : "";
    }
    case "schemat": {
      const n = b.items.filter((i) => i.trim()).length;
      if (n < L.minChain) return "Schemat potrzebuje co najmniej dwóch etapów.";
      return n > L.maxChain ? `W schemacie mieści się najwyżej ${L.maxChain} etapów.` : "";
    }
    case "porownanie": {
      if (!b.left.trim() || !b.right.trim()) return "Wpisz, co porównujesz: nagłówek lewej i prawej kolumny.";
      const n = b.rows.filter((r) => r[0].trim() || r[1].trim()).length;
      if (n < 1) return "Dodaj co najmniej jeden wiersz porównania.";
      return n > L.maxRows ? `W porównaniu mieści się najwyżej ${L.maxRows} wierszy.` : "";
    }
    case "cytat":
      return b.quote.trim() ? "" : "Wpisz treść cytatu.";
    case "pytanie": {
      if (!b.question.trim()) return "Wpisz pytanie.";
      const n = b.options.filter((o) => o.trim()).length;
      if (n === 1) return "Dodaj drugą odpowiedź albo usuń tę jedną (wtedy pytanie jest otwarte).";
      return n > L.maxOptions ? `Pytanie ma najwyżej ${L.maxOptions} odpowiedzi.` : "";
    }
    default:
      return "";
  }
}

/** Cytat w polskim cudzysłowie, bez dokładania drugiego, gdy nauczyciel już go wpisał. */
export const quoted = (s: string) => `„${s.replace(/^[„"“«]+|[”"“»]+$/g, "")}”`;

/** Klucz do pytania: na slajdzie by go zdradził, więc trafia do notatek prelegenta. */
export function answerNote(b: SlideBody): string {
  if (b.layout !== "pytanie" || b.answer < 0) return "";
  return `Poprawna odpowiedź: ${ANSWER_LETTERS[b.answer]}. ${b.options[b.answer]}`;
}
