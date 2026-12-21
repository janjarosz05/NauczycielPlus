/**
 * Elementy slajdu, które nauczyciel klika w edytorze: tytuł, punkt, data na osi, komórka porównania, własna ramka.
 *
 * Każdy ma nazwę, np. „title”, „item:2”, „event:0:date”, „row:1:0”, „option:3”, „extra:k3f”. Tą samą nazwą geometria
 * (shapes.ts) podpisuje narysowany tekst, a slajd zapamiętuje pod nią wygląd (SlideDraft.looks). Wszystkie
 * operacje to czyste funkcje: dostają treść slajdu i zwracają nową, więc „Cofnij” to po prostu poprzednia treść.
 */
import type { Theme } from "../themes";
import type { PartLook, SlideDraft, SlideExtra, SlideLayout } from "../types";
import { ANSWER_LETTERS, convertBody, missingFor, readSlide, SLIDE_LIMITS, writeSlide, type SlideBody } from "./layouts";
import { drawnText, drawSlide, SLIDE_H, SLIDE_W, type Area } from "./shapes";

/** Slajd w trakcie edycji: treść w układzie zamiast linii, bo może być chwilowo niedokończona. */
export interface SlideDoc {
  title: string;
  body: SlideBody;
  looks: Record<string, PartLook>;
  extras: SlideExtra[];
  notes: string;
  /** Treść wpisana w innych układach. Powrót do układu oddaje ją bez zmian, więc można śmiało próbować. */
  others: Partial<Record<SlideLayout, { body: SlideBody; looks: Record<string, PartLook> }>>;
}

/** Więcej własnych elementów robi ze slajdu tablicę ogłoszeń. */
export const MAX_EXTRAS = 12;
export const MAX_POINTS = 10;

// ---------- Listy: punkty, wydarzenia, wiersze, odpowiedzi ----------

type ListName = "item" | "event" | "row" | "option";
const LIST_PART = /^(item|event|row|option):(\d+)(:.+)?$/;

/** Miejsce elementu na liście: „event:1:label” to wydarzenie numer 1. null: element nie jest częścią listy. */
export function listSpot(part: string): { list: ListName; index: number; tail: string } | null {
  const m = LIST_PART.exec(part);
  return m ? { list: m[1] as ListName, index: Number(m[2]), tail: m[3] ?? "" } : null;
}

/** Elementy listy w układzie, w postaci, którą da się przestawiać bez wiedzy, co jest w środku. */
function listOf(b: SlideBody): { name: ListName; rows: unknown[]; min: number; max: number } | null {
  const L = SLIDE_LIMITS;
  switch (b.layout) {
    case "punkty":
      return { name: "item", rows: b.items, min: 1, max: MAX_POINTS };
    case "schemat":
      return { name: "item", rows: b.items, min: L.minChain, max: L.maxChain };
    case "os-czasu":
      return { name: "event", rows: b.events, min: L.minChain, max: L.maxChain };
    case "porownanie":
      return { name: "row", rows: b.rows, min: 1, max: L.maxRows };
    case "pytanie":
      return { name: "option", rows: b.options, min: 0, max: L.maxOptions };
    default:
      return null;
  }
}

/** Układa listę na nowo: `order` to stare numery w nowej kolejności, -1 to nowy pusty element. Wygląd idzie za treścią. */
function reorder(d: SlideDoc, order: number[]): SlideDoc {
  const b = d.body;
  const name = listOf(b)?.name;
  const pick = <T>(rows: T[], empty: T) => order.map((i) => (i < 0 ? empty : rows[i]));
  let body: SlideBody = b;
  switch (b.layout) {
    case "punkty":
    case "schemat":
      body = { ...b, items: pick(b.items, "") };
      break;
    case "os-czasu":
      body = { ...b, events: pick(b.events, { date: "", label: "" }) };
      break;
    case "porownanie":
      body = { ...b, rows: pick<[string, string]>(b.rows, ["", ""]) };
      break;
    case "pytanie":
      body = { ...b, options: pick(b.options, ""), answer: b.answer < 0 ? -1 : order.indexOf(b.answer) };
      break;
    default:
      return d;
  }
  const looks: Record<string, PartLook> = {};
  for (const [part, look] of Object.entries(d.looks)) {
    const at = listSpot(part);
    const to = at?.list === name ? order.indexOf(at!.index) : -1;
    if (at?.list !== name) looks[part] = look;
    else if (to >= 0) looks[`${at!.list}:${to}${at!.tail}`] = look;
  }
  return { ...d, body, looks };
}

const indexes = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Dokłada puste miejsca, żeby w układzie było co kliknąć (np. dwa wydarzenia na pustej osi). */
function pad(b: SlideBody): SlideBody {
  const list = listOf(b);
  if (!list || list.rows.length >= list.min) return b;
  const doc = { title: "", body: b, looks: {}, extras: [], notes: "", others: {} };
  return reorder(doc, [...indexes(list.rows.length), ...Array<number>(list.min - list.rows.length).fill(-1)]).body;
}

// ---------- Slajd z zapisu i do zapisu ----------

export function openSlide(d: SlideDraft): SlideDoc {
  return { title: d.title, body: pad(readSlide(d)), looks: d.looks ?? {}, extras: d.extras ?? [], notes: d.notes, others: {} };
}

const blank = (row: unknown) => (typeof row === "string" ? !row.trim() : Object.values(row as object).every((v) => !String(v).trim()));

/** Wygląd bez pól, które nic nie zmieniają. */
function tidy(look: PartLook): PartLook | null {
  const out: PartLook = {};
  if (look.scale !== undefined && look.scale !== 1) out.scale = look.scale;
  if (look.bold !== undefined) out.bold = look.bold;
  if (look.italic !== undefined) out.italic = look.italic;
  if (look.color) out.color = look.color;
  if (look.mark) out.mark = true;
  if (look.align) out.align = look.align;
  return Object.keys(out).length ? out : null;
}

/** Zapis slajdu. Puste miejsca (i dołożony tekst bez treści) znikają, a wygląd pozostałych elementów zostaje przy swojej treści. */
export function closeSlide(doc: SlideDoc, base: SlideDraft): SlideDraft {
  const rows = listOf(doc.body)?.rows;
  const full = rows ? reorder(doc, indexes(rows.length).filter((i) => !blank(rows[i]))) : doc;
  const d = { ...full, extras: full.extras.filter((e) => e.kind !== "tekst" || e.text.trim()) };
  const rest = { ...base };
  delete rest.layout;
  delete rest.looks;
  delete rest.extras;
  const looks = Object.fromEntries(
    Object.keys(d.looks).sort().flatMap((part) => {
      const look = tidy(d.looks[part]);
      return look && hasPart(d, part) ? [[part, look] as const] : [];
    }),
  );
  return {
    ...rest,
    title: d.title.replace(/\s+/g, " ").trim(),
    bullets: writeSlide(d.body),
    ...(d.body.layout === "punkty" ? {} : { layout: d.body.layout }),
    ...(Object.keys(looks).length ? { looks } : {}),
    ...(d.extras.length ? { extras: d.extras } : {}),
    notes: d.notes.trim(),
  };
}

/** Czego brakuje, żeby zapisać slajd. Pusty tekst: niczego. */
export const missingIn = (d: SlideDoc) => (d.title.trim() ? missingFor(d.body) : "Wpisz tytuł slajdu.");

// ---------- Jeden element ----------

const extraId = (part: string) => (part.startsWith("extra:") ? part.slice(6) : null);
export const extraOf = (d: SlideDoc, part: string) => d.extras.find((e) => e.id === extraId(part));

/** Wszystkie elementy slajdu z tekstem, w kolejności czytania. */
export function partsOf(d: SlideDoc): string[] {
  const b = d.body;
  const inside = (): string[] => {
    switch (b.layout) {
      case "os-czasu":
        return b.events.flatMap((_, i) => [`event:${i}:date`, `event:${i}:label`]);
      case "porownanie":
        return ["head:left", "head:right", ...b.rows.flatMap((_, i) => [`row:${i}:0`, `row:${i}:1`])];
      case "cytat":
        return ["quote", "source", "question"];
      case "pytanie":
        return ["question", ...b.options.map((_, i) => `option:${i}`)];
      default:
        return b.items.map((_, i) => `item:${i}`);
    }
  };
  return ["title", ...inside(), ...d.extras.map((e) => `extra:${e.id}`)];
}

export const hasPart = (d: SlideDoc, part: string) => partsOf(d).includes(part);

/** Tekst elementu. */
export function readPart(d: SlideDoc, part: string): string {
  const b = d.body;
  const at = listSpot(part);
  const extra = extraOf(d, part);
  if (extra) return extra.kind === "strzalka" ? "" : extra.text;
  if (part === "title") return d.title;
  if (b.layout === "cytat") return part === "quote" ? b.quote : part === "source" ? b.source : b.question;
  if (b.layout === "porownanie" && !at) return part === "head:left" ? b.left : b.right;
  if (b.layout === "pytanie" && !at) return b.question;
  if (!at) return "";
  switch (b.layout) {
    case "os-czasu":
      return b.events[at.index]?.[at.tail === ":date" ? "date" : "label"] ?? "";
    case "porownanie":
      return b.rows[at.index]?.[at.tail === ":0" ? 0 : 1] ?? "";
    case "pytanie":
      return b.options[at.index] ?? "";
    default:
      return b.items[at.index] ?? "";
  }
}

const swap = <T>(list: T[], i: number, value: T) => list.map((x, j) => (j === i ? value : x));

export function writePart(d: SlideDoc, part: string, text: string): SlideDoc {
  const b = d.body;
  const at = listSpot(part);
  if (part === "title") return { ...d, title: text };
  if (extraId(part)) return { ...d, extras: d.extras.map((e) => (e.id === extraId(part) && e.kind !== "strzalka" ? { ...e, text } : e)) };
  const set = (body: SlideBody): SlideDoc => ({ ...d, body });
  switch (b.layout) {
    case "cytat":
      return set(part === "quote" ? { ...b, quote: text } : part === "source" ? { ...b, source: text } : { ...b, question: text });
    case "os-czasu":
      return at ? set({ ...b, events: swap(b.events, at.index, { ...b.events[at.index], [at.tail === ":date" ? "date" : "label"]: text }) }) : d;
    case "porownanie": {
      if (!at) return set(part === "head:left" ? { ...b, left: text } : { ...b, right: text });
      const [l, r] = b.rows[at.index];
      return set({ ...b, rows: swap(b.rows, at.index, at.tail === ":0" ? [text, r] : [l, text]) });
    }
    case "pytanie":
      return set(at ? { ...b, options: swap(b.options, at.index, text) } : { ...b, question: text });
    default:
      return at ? set({ ...b, items: swap(b.items, at.index, text) }) : d;
  }
}

/** Nazwa elementu dla nauczyciela, na pasku nad slajdem i dla czytnika ekranu. */
export function partName(d: SlideDoc, part: string): string {
  const at = listSpot(part);
  const extra = extraOf(d, part);
  if (extra) return { tekst: "Twój tekst", ramka: "Twoja ramka", strzalka: "Strzałka" }[extra.kind];
  if (part === "title") return "Tytuł slajdu";
  if (part === "head:left") return "Nagłówek lewej kolumny";
  if (part === "head:right") return "Nagłówek prawej kolumny";
  if (part === "quote") return "Cytat";
  if (part === "source") return "Skąd pochodzi cytat";
  if (part === "question") return d.body.layout === "cytat" ? "Pytanie do uczniów" : "Pytanie";
  if (!at) return "";
  const no = at.index + 1;
  if (at.list === "event") return at.tail === ":date" ? `Data ${no}` : `Wydarzenie ${no}`;
  if (at.list === "row") return `Wiersz ${no}, ${at.tail === ":0" ? "lewa" : "prawa"} kolumna`;
  if (at.list === "option") return `Odpowiedź ${ANSWER_LETTERS[at.index] ?? no}`;
  return d.body.layout === "schemat" ? `Etap ${no}` : `Punkt ${no}`;
}

/** Podpowiedź w pustym elemencie. */
export function partHint(d: SlideDoc, part: string): string {
  const at = listSpot(part);
  if (part === "title") return "Wpisz tytuł";
  if (part === "quote") return "Wpisz cytat";
  if (part === "source") return "Skąd pochodzi cytat?";
  if (part === "question") return d.body.layout === "cytat" ? "Pytanie do uczniów (nieobowiązkowe)" : "Wpisz pytanie";
  if (part.startsWith("head:")) return "Co porównujesz?";
  if (at?.list === "event") return at.tail === ":date" ? "Data" : "Co się stało?";
  if (at?.list === "option") return "Wpisz odpowiedź";
  if (at?.list === "item" && d.body.layout === "schemat") return "Etap";
  return "Wpisz tekst";
}

// ---------- Dodawanie, usuwanie, kolejność ----------

/** Zmiana slajdu razem z elementem, który ma być potem zaznaczony. */
export interface Change {
  doc: SlideDoc;
  select: string | null;
}

/** Nazwa przycisku dokładającego kolejny element listy. null: w tym układzie nie ma czego dokładać. */
export function addLabel(b: SlideBody): string | null {
  const labels: Partial<Record<SlideLayout, string>> = {
    punkty: "Punkt", "os-czasu": "Wydarzenie", schemat: "Etap", porownanie: "Wiersz", pytanie: "Odpowiedź",
  };
  return labels[b.layout] ?? null;
}

export function canAdd(b: SlideBody): boolean {
  const list = listOf(b);
  return !!list && list.rows.length < list.max;
}

/** Nowy pusty element listy: za wskazanym albo na końcu. Pytanie otwarte dostaje od razu dwie odpowiedzi. */
export function addToList(d: SlideDoc, after?: string | null): Change | null {
  const list = listOf(d.body);
  if (!list || !canAdd(d.body)) return null;
  const at = after ? listSpot(after) : null;
  const n = list.rows.length;
  const to = at?.list === list.name ? at.index + 1 : n;
  const fresh = list.name === "option" && n === 0 ? [-1, -1] : [-1];
  const order = [...indexes(to), ...fresh, ...indexes(n).slice(to)];
  const tail = list.name === "event" ? ":date" : list.name === "row" ? ":0" : "";
  return { doc: reorder(d, order), select: `${list.name}:${to}${tail}` };
}

/** Punkty wklejone jako kilka linii: pierwsza trafia do wskazanego elementu, następne pod nim. */
export function pasteLines(d: SlideDoc, part: string, lines: string[]): Change {
  let change: Change = { doc: writePart(d, part, lines[0] ?? ""), select: part };
  for (const line of lines.slice(1)) {
    const next = addToList(change.doc, change.select);
    if (!next?.select) break;
    change = { doc: writePart(next.doc, next.select, line), select: next.select };
  }
  return change;
}

const without = (looks: Record<string, PartLook>, part: string) => Object.fromEntries(Object.entries(looks).filter(([p]) => p !== part));

/** Czy element da się usunąć w całości. Pozostałe (tytuł, cytat) można tylko wyczyścić. */
export function canRemove(d: SlideDoc, part: string): boolean {
  if (extraId(part)) return true;
  const list = listOf(d.body);
  return !!list && listSpot(part)?.list === list.name && list.rows.length > list.min;
}

/** Usuwa element, a gdy układ go potrzebuje, tylko czyści jego tekst. */
export function removePart(d: SlideDoc, part: string): Change {
  const id = extraId(part);
  if (id) {
    return { doc: { ...d, looks: without(d.looks, part), extras: d.extras.filter((e) => e.id !== id) }, select: null };
  }
  const at = listSpot(part);
  if (!at || !canRemove(d, part)) return { doc: writePart(d, part, ""), select: part };
  const n = listOf(d.body)!.rows.length;
  const left = indexes(n).filter((i) => i !== at.index);
  // Jedna odpowiedź to nie wybór: usunięcie przedostatniej robi z pytania otwarte.
  if (at.list === "option" && left.length === 1) return { doc: reorder(d, []), select: "question" };
  return { doc: reorder(d, left), select: `${at.list}:${Math.min(at.index, left.length - 1)}${at.tail}` };
}

/** Przestawia element listy o jedno miejsce. null: nie ma dokąd. */
export function moveInList(d: SlideDoc, part: string, dir: -1 | 1): Change | null {
  const at = listSpot(part);
  const n = listOf(d.body)?.rows.length ?? 0;
  const to = at ? at.index + dir : -1;
  if (!at || to < 0 || to >= n) return null;
  const order = indexes(n);
  [order[at.index], order[to]] = [order[to], order[at.index]];
  return { doc: reorder(d, order), select: `${at.list}:${to}${at.tail}` };
}

/** Zmienia wygląd elementu. Pole ustawione na undefined wraca do tego z układu. */
export function setLook(d: SlideDoc, part: string, patch: PartLook): SlideDoc {
  const look = tidy({ ...d.looks[part], ...patch });
  const looks = without(d.looks, part);
  return { ...d, looks: look ? { ...looks, [part]: look } : looks };
}

/**
 * O stopień większe albo mniejsze litery. Tekst zawsze musi się zmieścić, więc gdy nie ma już miejsca
 * (albo litery są najmniejsze z czytelnych), nic by się nie zmieniło i funkcja zwraca null.
 */
export function resizePart(d: SlideDoc, part: string, dir: -1 | 1, theme: Theme): SlideDoc | null {
  const size = (doc: SlideDoc) => drawnText(drawSlide(doc, theme, true), part)?.size ?? 0;
  const now = size(d);
  const scale = d.looks[part]?.scale ?? 1;
  for (let step = 1; step <= 3; step++) {
    const next = Math.round((scale + dir * step * 0.1) * 10) / 10;
    if (next < 0.5 || next > 2) return null;
    const doc = setLook(d, part, { scale: next });
    if ((size(doc) - now) * dir > 0) return doc;
  }
  return null;
}

/**
 * Treść zmieniona w polach formularza. Pole nie wie, że wiersz numer 3 jest teraz numerem 2, więc wygląd
 * dopasowujemy po tym, co zostało takie samo na początku i na końcu listy.
 */
export function replaceBody(d: SlideDoc, body: SlideBody): SlideDoc {
  const [was, now] = [listOf(d.body), listOf(body)];
  if (!was || !now || was.name !== now.name || was.rows.length === now.rows.length) return { ...d, body };
  const [a, b] = [was.rows, now.rows].map((rows) => rows.map((r) => JSON.stringify(r)));
  const shorter = Math.min(a.length, b.length);
  let head = 0;
  while (head < shorter && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < shorter - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const order = b.map((_, i) => (i < head ? i : i >= b.length - tail ? i + a.length - b.length : -1));
  return { ...d, body, looks: reorder(d, order).looks };
}

export function setLayout(d: SlideDoc, to: SlideLayout): SlideDoc {
  if (to === d.body.layout) return d;
  /** Wygląd tytułu i własnych elementów nie zależy od układu, więc idzie z nauczycielem dalej. */
  const own = ([part]: [string, PartLook]) => part === "title" || part.startsWith("extra:");
  const split = (mine: boolean) => Object.fromEntries(Object.entries(d.looks).filter((e) => own(e) === mine));
  const others = { ...d.others, [d.body.layout]: { body: d.body, looks: split(false) } };
  const back = d.others[to];
  return { ...d, others, body: back?.body ?? pad(convertBody(d.body, to)), looks: { ...split(true), ...back?.looks } };
}

/** Zaznacza poprawną odpowiedź albo cofa zaznaczenie. */
export function toggleAnswer(d: SlideDoc, part: string): SlideDoc {
  const at = listSpot(part);
  if (d.body.layout !== "pytanie" || at?.list !== "option") return d;
  return { ...d, body: { ...d.body, answer: d.body.answer === at.index ? -1 : at.index } };
}

// ---------- Własne elementy: miejsce i rozmiar ----------

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
/** Dokładność setnej części cala wystarcza, a zapis nie puchnie od ułamków. */
const round = (v: number) => Math.round(v * 100) / 100;
const MIN_W = 1;
const MIN_H = 0.6;

/** Pilnuje, żeby element nie wyszedł poza slajd i nie był za mały, żeby go złapać. */
export function keepOnSlide(e: SlideExtra): SlideExtra {
  if (e.kind === "strzalka") {
    return {
      ...e,
      x1: round(clamp(e.x1, 0, SLIDE_W)), x2: round(clamp(e.x2, 0, SLIDE_W)),
      y1: round(clamp(e.y1, 0, SLIDE_H)), y2: round(clamp(e.y2, 0, SLIDE_H)),
    };
  }
  const w = clamp(e.w, MIN_W, SLIDE_W);
  const h = e.kind === "ramka" ? clamp(e.h, MIN_H, SLIDE_H) : 0.4;
  const spot = { x: round(clamp(e.x, 0, SLIDE_W - w)), y: round(clamp(e.y, 0, SLIDE_H - h)), w: round(w) };
  return e.kind === "ramka" ? { ...e, ...spot, h: round(h) } : { ...e, ...spot };
}

/** Uchwyt, za który nauczyciel ciągnie: cały element, prawa krawędź, róg albo koniec strzałki. */
export type Grip = "move" | "width" | "size" | "start" | "end";

export function dragExtra(e: SlideExtra, grip: Grip, dx: number, dy: number): SlideExtra {
  if (e.kind === "strzalka") {
    if (grip === "start") return keepOnSlide({ ...e, x1: e.x1 + dx, y1: e.y1 + dy });
    if (grip === "end") return keepOnSlide({ ...e, x2: e.x2 + dx, y2: e.y2 + dy });
    // Cała strzałka zatrzymuje się na krawędzi slajdu, zamiast się na niej zginać.
    const mx = clamp(dx, -Math.min(e.x1, e.x2), SLIDE_W - Math.max(e.x1, e.x2));
    const my = clamp(dy, -Math.min(e.y1, e.y2), SLIDE_H - Math.max(e.y1, e.y2));
    return keepOnSlide({ ...e, x1: e.x1 + mx, x2: e.x2 + mx, y1: e.y1 + my, y2: e.y2 + my });
  }
  if (grip === "move") return keepOnSlide({ ...e, x: e.x + dx, y: e.y + dy });
  const w = clamp(e.w + dx, MIN_W, SLIDE_W - e.x);
  return keepOnSlide(e.kind === "ramka" && grip === "size" ? { ...e, w, h: clamp(e.h + dy, MIN_H, SLIDE_H - e.y) } : { ...e, w });
}

/** Prawie pozioma albo prawie pionowa strzałka dostaje dokładnie ten kierunek. */
export function straighten(e: SlideExtra, grip: Grip): SlideExtra {
  if (e.kind !== "strzalka" || grip === "move") return e;
  const flat = Math.abs(e.y2 - e.y1) < 0.12;
  const upright = !flat && Math.abs(e.x2 - e.x1) < 0.12;
  const [x, y] = grip === "end" ? [e.x1, e.y1] : [e.x2, e.y2];
  return { ...e, ...(flat ? { y1: y, y2: y } : {}), ...(upright ? { x1: x, x2: x } : {}) };
}

export interface Guides {
  /** Linie pomocnicze do pokazania (w calach). */
  x?: number;
  y?: number;
}

/**
 * Przyciąganie przy przesuwaniu: do środka slajdu i do marginesów treści. Zwraca element po dociągnięciu
 * i linie, do których trafił. `h`: wysokość na ekranie, bo tekst sam jej nie zapisuje.
 */
export function snap(e: SlideExtra, h: number, area: Area): { extra: SlideExtra; guides: Guides } {
  if (e.kind === "strzalka") return { extra: e, guides: {} };
  const near = 0.1;
  const best = (edges: [at: number, line: number][]) =>
    edges.map(([at, line]) => ({ line, by: line - at })).filter((s) => Math.abs(s.by) <= near).sort((a, b) => Math.abs(a.by) - Math.abs(b.by))[0];
  const x = best([[e.x + e.w / 2, SLIDE_W / 2], [e.x, area.x], [e.x + e.w, area.x + area.w]]);
  const y = best([[e.y + h / 2, SLIDE_H / 2], [e.y, area.y], [e.y + h, area.y + area.h]]);
  return {
    extra: keepOnSlide({ ...e, x: e.x + (x?.by ?? 0), y: e.y + (y?.by ?? 0) }),
    guides: { ...(x ? { x: x.line } : {}), ...(y ? { y: y.line } : {}) },
  };
}

/** Wspólne pole dwóch prostokątów, w calach kwadratowych. */
export const overlap = (a: Area, b: Area) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Miejsce na nowy element: tam, gdzie najmniej zasłania, a z równie dobrych najbliżej prawego dolnego rogu. */
export function freeSpot(w: number, h: number, taken: readonly Area[], area: Area): { x: number; y: number } {
  let best = { x: area.x, y: area.y, cost: Infinity };
  const right = area.x + area.w - w;
  const bottom = area.y + area.h - h;
  for (let y = area.y; y <= bottom + 0.001; y += 0.2) {
    for (let x = area.x; x <= right + 0.001; x += 0.2) {
      const covered = taken.reduce((sum, t) => sum + overlap({ x, y, w, h }, t), 0);
      const cost = covered * 100 + (right - x) + (bottom - y);
      if (cost < best.cost - 0.0001) best = { x, y, cost };
    }
  }
  return { x: round(best.x), y: round(best.y) };
}

/** Nowy element nauczyciela w wolnym miejscu slajdu. null: jest ich już za dużo. */
export function addExtra(d: SlideDoc, kind: SlideExtra["kind"], id: string, taken: readonly Area[], area: Area): Change | null {
  if (d.extras.length >= MAX_EXTRAS) return null;
  const [w, h] = kind === "tekst" ? [4, 0.5] : kind === "ramka" ? [3.4, 1.2] : [2.4, 0.6];
  const { x, y } = freeSpot(w, h, taken, area);
  const extra: SlideExtra =
    kind === "tekst"
      ? { id, kind, x, y, w, text: "" }
      : kind === "ramka"
        ? { id, kind, x, y, w, h, text: "" }
        : { id, kind, x1: x, y1: y + h / 2, x2: x + w, y2: y + h / 2 };
  return { doc: { ...d, extras: [...d.extras, keepOnSlide(extra)] }, select: `extra:${id}` };
}

export const updateExtra = (d: SlideDoc, extra: SlideExtra): SlideDoc => ({
  ...d,
  extras: d.extras.map((e) => (e.id === extra.id ? extra : e)),
});
