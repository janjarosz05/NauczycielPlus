/**
 * Język scen: kod, w którym AI zapisuje scenę, a nauczyciel może go przeczytać i poprawić.
 *
 *   rodzaj: wykres
 *   czas: 8
 *   funkcja: 2x + 1
 *   x: -5..5
 *   punkt: 0; 1 | przecięcie z osią y
 *   napis: Gdy x rośnie o 1, y rośnie o 2.
 *
 * To NIE jest program do wykonania, tylko opis sceny. Parser sprawdza każdą linię
 * i zwraca błędy po polsku z numerem linii, więc do silnika trafia wyłącznie poprawna scena.
 * Sprawdza też, czy scena się uda: czy tekst zmieści się w kadrze i czy czas wystarczy na całą treść.
 */
import { defaultXRange, piText, xAxisMode } from "./angles";
import { parseExpr } from "./expr";
import { approxMeasure, layoutProblems, minDuration, safeMeasure, type LayoutProblem, type Measure } from "./render";
import {
  defaultDuration,
  LETTERS,
  LIMITS,
  SCENE_KIND_LIST,
  SCENE_KINDS,
  type GraphPoint,
  type SceneContent,
  type SceneKind,
  type SceneSpec,
} from "./scene";

export interface CodeError {
  /** Numer linii (od 1). 0 oznacza błąd całej sceny, np. brak polecenia. */
  line: number;
  message: string;
}

export type ParseResult = { ok: true; scene: SceneSpec } | { ok: false; errors: CodeError[] };

const PL: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };

/** Zapis bez polskich znaków i wielkich liter: „Oś czasu” = „os czasu” = „os-czasu”. */
const plain = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => PL[c])
    .replace(/[\s_-]+/g, " ");

const KIND_NAMES: Record<string, SceneKind> = {
  plansza: "plansza",
  "plansza tytulowa": "plansza",
  tytul: "plansza",
  punkty: "punkty",
  lista: "punkty",
  kroki: "kroki",
  rozwiazanie: "kroki",
  wykres: "wykres",
  schemat: "schemat",
  proces: "schemat",
  "os czasu": "os-czasu",
  "linia czasu": "os-czasu",
  pytanie: "pytanie",
  quiz: "pytanie",
};

type Key = "rodzaj" | "czas" | "napis" | "tytul" | "podtytul" | "funkcja" | "x" | "y" | "punkt" | "pytanie" | "odpowiedz";

const KEY_NAMES: Record<string, Key> = {
  rodzaj: "rodzaj",
  czas: "czas",
  napis: "napis",
  tytul: "tytul",
  podtytul: "podtytul",
  funkcja: "funkcja",
  x: "x",
  y: "y",
  punkt: "punkt",
  pytanie: "pytanie",
  odpowiedz: "odpowiedz",
  "poprawna odpowiedz": "odpowiedz",
};

const KEY_LABEL: Record<Key, string> = {
  rodzaj: "rodzaj",
  czas: "czas",
  napis: "napis",
  tytul: "tytuł",
  podtytul: "podtytuł",
  funkcja: "funkcja",
  x: "x",
  y: "y",
  punkt: "punkt",
  pytanie: "pytanie",
  odpowiedz: "odpowiedź",
};

const COMMON: Key[] = ["rodzaj", "czas", "napis"];

const ALLOWED: Record<SceneKind, Key[]> = {
  plansza: ["tytul", "podtytul"],
  punkty: ["tytul"],
  kroki: ["tytul"],
  wykres: ["tytul", "funkcja", "x", "y", "punkt"],
  schemat: ["tytul"],
  "os-czasu": ["tytul"],
  pytanie: ["pytanie", "odpowiedz"],
};

const HAS_LIST: Record<SceneKind, boolean> = {
  plansza: false,
  punkty: true,
  kroki: true,
  wykres: false,
  schemat: true,
  "os-czasu": true,
  pytanie: true,
};

/** Najdłuższe dopuszczalne teksty. Silnik i tak dopasowuje rozmiar liter, ale ekran ma swoje granice. */
const MAX = {
  code: 4000,
  title: 90,
  subtitle: 120,
  caption: 160,
  item: 140,
  box: 90,
  step: 80,
  note: 60,
  date: 24,
  event: 90,
  question: 160,
  option: 80,
  pointLabel: 40,
};

const tooLong = (len: number, max: number) => `Za długi tekst (${len} znaków, najwyżej ${max}).`;

/** Liczba z przecinkiem albo kropką, a także proste wyrażenia bez x, np. „2pi” albo „pi/2”. */
function parseNumber(s: string): number | null {
  const t = s.trim().replace(/[−–]/g, "-");
  if (!t || /x/i.test(t)) return null;
  if (/^-?\d+(?:[.,]\d+)?$/.test(t)) return Number(t.replace(",", "."));
  const r = parseExpr(t);
  if (!r.ok) return null;
  const v = r.fn(0);
  return Number.isFinite(v) ? v : null;
}

function parseRange(value: string): [number, number] | string {
  const v = value
    .replace(/^od\s+/i, "")
    .replace(/[<>[\]()]/g, "")
    .trim();
  const parts = v.includes("..")
    ? v.split(/\.\.+/)
    : /\s+do\s+/i.test(v)
      ? v.split(/\s+do\s+/i)
      : v.includes(";")
        ? v.split(";")
        : v.split(",");
  const nums = parts.length === 2 ? parts.map(parseNumber) : [];
  if (nums.length !== 2 || nums[0] === null || nums[1] === null) return "Zakres zapisz tak: -5..5";
  const [a, b] = nums as [number, number];
  if (a >= b) return "Początek zakresu musi być mniejszy niż koniec.";
  if (b - a > 10_000) return "Zakres jest za szeroki (najwyżej 10 000).";
  return [a, b];
}

/** `degrees`: oś x jest w stopniach (wzór z x°), więc „90°” w punkcie to po prostu 90. */
function parsePoint(value: string, degrees = false): GraphPoint | string {
  const pipe = value.indexOf("|");
  const raw = (pipe >= 0 ? value.slice(0, pipe) : value).trim().replace(/^\(|\)$/g, "");
  const coords = degrees ? raw.replace(/[°º]/g, "") : raw;
  const label = pipe >= 0 ? value.slice(pipe + 1).trim() : "";
  const parts = coords.includes(";") ? coords.split(";") : coords.split(",");
  const nums = parts.length === 2 ? parts.map(parseNumber) : [];
  if (nums.length !== 2 || nums[0] === null || nums[1] === null) return "Punkt zapisz tak: punkt: 0; 1 | opis";
  if (label.length > MAX.pointLabel) return tooLong(label.length, MAX.pointLabel);
  return { x: nums[0] as number, y: nums[1] as number, label: label || undefined };
}

interface Line {
  value: string;
  line: number;
}

/** Po co scenie jej najkrótszy czas: dopisek do błędu „za krótki czas”. */
const WHY_MIN: Record<SceneKind, string> = {
  plansza: "żeby tytuł zdążył się pojawić i chwilę zostać na ekranie",
  punkty: "żeby wszystkie punkty zdążyły się pojawić i chwilę zostać na ekranie",
  kroki: "żeby wszystkie kroki zdążyły się pojawić i chwilę zostać na ekranie",
  wykres: "żeby zdążył narysować się wykres i pojawić wszystkie punkty",
  schemat: "żeby wszystkie etapy zdążyły się pojawić i chwilę zostać na ekranie",
  "os-czasu": "żeby wszystkie wydarzenia zdążyły się pojawić i chwilę zostać na ekranie",
  pytanie: "żeby uczniowie zdążyli pomyśleć i zobaczyć poprawną odpowiedź",
};

/** Nazwa elementu treści w komunikacie, np. „Odpowiedź C” albo „Krok 2”. */
function refName(kind: SceneKind, ref: string): string {
  const [name, idx] = ref.split(":");
  const no = Number(idx) + 1;
  switch (name) {
    case "title":
      return kind === "wykres" ? "Tytuł wykresu" : "Tytuł";
    case "subtitle":
      return "Podtytuł";
    case "caption":
      return "Napis na dole";
    case "question":
      return "Treść pytania";
    case "option":
      return `Odpowiedź ${LETTERS[no - 1]}`;
    case "item":
      return kind === "schemat" ? `Etap ${no}` : `Punkt ${no}`;
    case "step":
      return `Krok ${no}`;
    case "note":
      return `Komentarz do kroku ${no}`;
    case "date":
      return `Data ${no}. wydarzenia`;
    case "event":
      return `Opis ${no}. wydarzenia`;
    case "point":
      return `Opis ${no}. punktu`;
    default:
      return "Tekst";
  }
}

function layoutMessage(kind: SceneKind, p: LayoutProblem): string {
  const what = refName(kind, p.ref);
  return p.kind === "cut"
    ? `${what}: tekst nie mieści się w kadrze i zostałby ucięty „…”. Skróć go.`
    : `${what}: tekst wychodzi poza kadr, bo w scenie jest za dużo tekstu. Skróć teksty albo usuń część treści.`;
}

/** Polecenie z linii tekstu sceny, czytane tak jak przez parser. Komentarz i pozycja listy go nie mają. */
export function commandOf(line: string): Key | undefined {
  const s = line.trim();
  if (s.startsWith("#") || /^[-–—•*]/.test(s)) return undefined;
  const kv = /^([^:]{1,30}):/.exec(s);
  return kv ? KEY_NAMES[plain(kv[1])] : undefined;
}

const cache = new Map<string, ParseResult>();

/**
 * Czyta kod sceny. Zwraca scenę albo listę błędów (wszystkich naraz, żeby poprawić je za jednym razem).
 * Wynik zależy tylko od kodu, więc pamiętamy ostatnie odpowiedzi (podgląd woła parser przy każdym klawiszu).
 */
export function parseScene(code: string): ParseResult {
  const hit = cache.get(code);
  if (hit) return hit;
  const result = parseUncached(code);
  if (cache.size >= 300) cache.clear();
  cache.set(code, result);
  return result;
}

function parseUncached(code: string): ParseResult {
  if (code.length > MAX.code) {
    return { ok: false, errors: [{ line: 0, message: `Tekst sceny jest za długi (najwyżej ${MAX.code} znaków).` }] };
  }
  const errors: CodeError[] = [];
  const err = (line: number, message: string) => {
    errors.push({ line, message });
  };

  const fields = new Map<Key, Line>();
  const points: Line[] = [];
  const items: Line[] = [];

  code.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    const s = raw.trim();
    if (!s || s.startsWith("#")) return;
    const item = /^(?:[-–—•*]|\d{1,2}[.)])\s+(.*)$/.exec(s);
    if (item) {
      items.push({ value: item[1].trim(), line });
      return;
    }
    if (/^[-–—•*]\S/.test(s)) {
      err(line, "Po myślniku dodaj spację, np. „- punkt”.");
      return;
    }
    const kv = /^([^:]{1,30}):(.*)$/.exec(s);
    if (!kv) {
      err(line, "Nie rozumiem tej linii. Użyj „polecenie: wartość” albo „- punkt listy”.");
      return;
    }
    const key = KEY_NAMES[plain(kv[1])];
    if (!key) {
      err(line, `Nie znam polecenia „${kv[1].trim()}”. Punkt listy zacznij od „- ”.`);
      return;
    }
    const value = kv[2].trim();
    if (key === "punkt") {
      points.push({ value, line });
      return;
    }
    if (fields.has(key)) {
      err(line, `Polecenie „${KEY_LABEL[key]}” pojawia się drugi raz.`);
      return;
    }
    fields.set(key, { value, line });
  });

  const kindField = fields.get("rodzaj");
  if (!kindField) {
    err(0, "Brakuje linii „rodzaj: …”, np. rodzaj: punkty.");
    return { ok: false, errors };
  }
  const kind = KIND_NAMES[plain(kindField.value)];
  if (!kind) {
    err(
      kindField.line,
      `Nie znam rodzaju sceny „${kindField.value}”. Dostępne: ${SCENE_KIND_LIST.map((k) => k.code).join(", ")}.`,
    );
    return { ok: false, errors };
  }
  const kindCode = SCENE_KINDS[kind].code;

  for (const [key, f] of fields) {
    if (!COMMON.includes(key) && !ALLOWED[kind].includes(key)) {
      err(f.line, `Polecenie „${KEY_LABEL[key]}” nie pasuje do sceny „${kindCode}”.`);
    }
  }
  if (points.length && kind !== "wykres") err(points[0].line, "Polecenie „punkt” pasuje tylko do wykresu.");
  if (items.length && !HAS_LIST[kind]) {
    err(items[0].line, `Scena „${kindCode}” nie ma listy. Usuń linie zaczynające się od „- ”.`);
  }

  const text = (key: Key, max: number, required = false): string | undefined => {
    const f = fields.get(key);
    if (!f?.value) {
      if (required) err(f?.line ?? 0, `Brakuje „${KEY_LABEL[key]}: …”.`);
      return undefined;
    }
    if (f.value.length > max) err(f.line, tooLong(f.value.length, max));
    return f.value;
  };

  const list = (min: number, max: number, maxLen: number, missing: string): Line[] => {
    if (items.length < min) err(0, missing);
    if (items.length > max) err(items[max].line, `Za dużo pozycji: najwyżej ${max}.`);
    const kept = items.slice(0, max);
    for (const it of kept) {
      if (!it.value) err(it.line, "Pusta pozycja listy.");
      else if (it.value.length > maxLen) err(it.line, tooLong(it.value.length, maxLen));
    }
    return kept;
  };

  let duration: number | undefined;
  const czas = fields.get("czas");
  if (czas) {
    const m = /^(\d+(?:[.,]\d+)?)\s*(?:s|sek|sekund[ay]?)?\.?$/i.exec(czas.value);
    const v = m ? Number(m[1].replace(",", ".")) : NaN;
    if (!m) err(czas.line, "Czas podaj w sekundach, np. „czas: 8”.");
    else if (v < LIMITS.minDuration || v > LIMITS.maxDuration) {
      err(czas.line, `Czas sceny to od ${LIMITS.minDuration} do ${LIMITS.maxDuration} sekund.`);
    } else duration = v;
  }
  const caption = text("napis", MAX.caption);
  const { maxItems } = LIMITS;

  let scene: SceneContent | undefined;
  switch (kind) {
    case "plansza":
      scene = { kind, title: text("tytul", MAX.title, true) ?? "", subtitle: text("podtytul", MAX.subtitle) };
      break;

    case "punkty":
      scene = {
        kind,
        title: text("tytul", MAX.title),
        items: list(1, maxItems, MAX.item, "Dodaj co najmniej jeden punkt: linię zaczynającą się od „- ”.").map(
          (it) => it.value,
        ),
      };
      break;

    case "schemat":
      scene = {
        kind,
        title: text("tytul", MAX.title),
        items: list(LIMITS.minChain, maxItems, MAX.box, "Schemat potrzebuje co najmniej 2 etapów (linie „- etap”).").map(
          (it) => it.value,
        ),
      };
      break;

    case "kroki": {
      const steps = list(1, maxItems, MAX.item, "Dodaj co najmniej jeden krok: linię zaczynającą się od „- ”.").map(
        (it) => {
          const k = it.value.lastIndexOf(" | ");
          const stepText = k >= 0 ? it.value.slice(0, k).trim() : it.value;
          const note = k >= 0 ? it.value.slice(k + 3).trim() : "";
          if (stepText.length > MAX.step) err(it.line, `Krok jest za długi (${stepText.length} znaków, najwyżej ${MAX.step}).`);
          if (note.length > MAX.note) err(it.line, `Komentarz jest za długi (${note.length} znaków, najwyżej ${MAX.note}).`);
          return { text: stepText, note: note || undefined };
        },
      );
      scene = { kind, title: text("tytul", MAX.title), steps };
      break;
    }

    case "os-czasu": {
      const events = list(
        LIMITS.minChain,
        maxItems,
        MAX.date + MAX.event + 3,
        "Oś czasu potrzebuje co najmniej 2 wydarzeń (linie „- data | wydarzenie”).",
      ).map((it) => {
        const k = it.value.indexOf("|");
        if (k < 0) err(it.line, "Wpisz datę i wydarzenie, np. „- 966 | Chrzest Polski”.");
        const date = k >= 0 ? it.value.slice(0, k).trim() : it.value;
        const label = k >= 0 ? it.value.slice(k + 1).trim() : "";
        if (date.length > MAX.date) err(it.line, `Data jest za długa (najwyżej ${MAX.date} znaków).`);
        if (label.length > MAX.event) err(it.line, tooLong(label.length, MAX.event));
        if (k >= 0 && (!date || !label)) err(it.line, "Wpisz datę i wydarzenie, np. „- 966 | Chrzest Polski”.");
        return { date, label };
      });
      scene = { kind, title: text("tytul", MAX.title), events };
      break;
    }

    case "pytanie": {
      const question = text("pytanie", MAX.question, true) ?? "";
      const options = list(
        LIMITS.minOptions,
        LIMITS.maxOptions,
        MAX.option,
        "Pytanie potrzebuje co najmniej 2 odpowiedzi (linie „- odpowiedź”).",
      ).map((it) => it.value);
      let answer = -1;
      const ans = fields.get("odpowiedz");
      if (!ans?.value) err(ans?.line ?? 0, "Brakuje „odpowiedź: …” z literą poprawnej odpowiedzi, np. odpowiedź: B.");
      else {
        const m = /^([a-d]|[1-4])\W*$/i.exec(ans.value.trim());
        answer = m ? (/\d/.test(m[1]) ? Number(m[1]) - 1 : LETTERS.indexOf(m[1].toUpperCase())) : -1;
        if (answer < 0 || answer >= options.length) {
          const letters = LETTERS.slice(0, Math.max(options.length, 1)).split("").join(", ");
          err(ans.line, `Odpowiedź „${ans.value}” nie pasuje. Wpisz jedną z liter: ${letters}.`);
        }
      }
      scene = { kind, question, options, answer };
      break;
    }

    case "wykres": {
      const fnField = fields.get("funkcja");
      let fn: ((x: number) => number) | undefined;
      if (!fnField?.value) err(fnField?.line ?? 0, "Brakuje „funkcja: …”, np. funkcja: 2x + 1.");
      else {
        const r = parseExpr(fnField.value);
        if (r.ok) fn = r.fn;
        else err(fnField.line, r.error);
      }
      // Wzór z x° (np. sin(x°)): oś x jest w stopniach, więc „x: 0°..360°” znaczy 0..360.
      const degrees = xAxisMode(fnField?.value ?? "") === "deg";
      const rangeOf = (key: "x" | "y"): [number, number] | undefined => {
        const f = fields.get(key);
        if (!f) return undefined;
        const r = parseRange(key === "x" && degrees ? f.value.replace(/[°º]/g, "") : f.value);
        if (typeof r === "string") {
          err(f.line, r);
          return undefined;
        }
        return r;
      };
      const x = rangeOf("x") ?? defaultXRange(fnField?.value ?? "");
      const y = rangeOf("y");
      if (points.length > LIMITS.maxPoints) err(points[LIMITS.maxPoints].line, `Za dużo punktów: najwyżej ${LIMITS.maxPoints}.`);
      const pts: GraphPoint[] = [];
      for (const p of points.slice(0, LIMITS.maxPoints)) {
        const r = parsePoint(p.value, degrees);
        if (typeof r === "string") {
          err(p.line, r);
          continue;
        }
        const eps = 1e-9;
        if (r.x < x[0] - eps || r.x > x[1] + eps) err(p.line, "Punkt leży poza zakresem osi x.");
        else if (y && (r.y < y[0] - eps || r.y > y[1] + eps)) err(p.line, "Punkt leży poza zakresem osi y.");
        else pts.push(r);
      }
      if (fn && fnField) {
        let finite = 0;
        for (let i = 0; i <= 100; i++) if (Number.isFinite(fn(x[0] + ((x[1] - x[0]) * i) / 100))) finite++;
        if (finite < 2) err(fnField.line, "Funkcja nie ma wartości w tym zakresie x. Zmień zakres albo wzór.");
      }
      scene = { kind, title: text("tytul", MAX.title), fn: fnField?.value ?? "", x, y, points: pts };
      break;
    }
  }

  // Najpierw błędy w konkretnych liniach (po kolei), na końcu ogólne braki.
  const order = (e: CodeError) => (e.line === 0 ? Infinity : e.line);
  const failed = (): ParseResult => ({ ok: false, errors: errors.sort((a, b) => order(a) - order(b)) });
  if (errors.length) return failed();

  // Scena jest poprawnie zapisana. Teraz: czy się uda? Czas musi wystarczyć na całą treść…
  const withCaption = { ...scene, caption } as SceneSpec;
  const min = minDuration(withCaption);
  if (czas && duration !== undefined && duration < min) {
    err(czas.line, `Za krótki czas: ta scena potrzebuje co najmniej ${codeNumber(min)} s, ${WHY_MIN[kind]}.`);
  }
  const spec = { ...withCaption, duration: duration ?? Math.max(defaultDuration(withCaption), min) } as SceneSpec;

  // …a każdy tekst musi zmieścić się w kadrze (sprawdzamy ostrożną miarą, szerszą od zwykłych czcionek).
  const lineOf = (ref: string): number => {
    const [name, idx] = ref.split(":");
    const i = Number(idx);
    switch (name) {
      case "title":
        return fields.get("tytul")?.line ?? fields.get("funkcja")?.line ?? 0;
      case "subtitle":
        return fields.get("podtytul")?.line ?? 0;
      case "caption":
        return fields.get("napis")?.line ?? 0;
      case "question":
        return fields.get("pytanie")?.line ?? 0;
      case "point":
        return points[i]?.line ?? 0;
      default:
        return items[i]?.line ?? 0;
    }
  };
  if (!errors.length) {
    // Sprawdzamy kilkoma szerokościami czcionki naraz. Szeroka może uciąć tekst, a wąska powiększa tytuł,
    // który wtedy zabiera miejsce treści. Scena przechodzi tylko, gdy mieści się przy każdej z nich.
    const byRef = new Map<string, LayoutProblem>();
    for (const m of CHECK_MEASURES)
      for (const p of layoutProblems(spec, m)) if (!byRef.has(p.ref) || p.kind === "cut") byRef.set(p.ref, p);
    const problems = [...byRef.values()];
    // Wszystkie ucięte teksty po kolei, a nadmiar treści raz (zwykle dotyczy kilku ostatnich elementów naraz).
    const overflow = problems.find((p) => p.kind === "overflow");
    for (const p of problems) if (p.kind === "cut" || p === overflow) err(lineOf(p.ref), layoutMessage(kind, p));
  }
  if (errors.length) return failed();
  return { ok: true, scene: spec };
}

/** Szerokości czcionki, przy których scena musi się zmieścić: węższa, zwykła i szersza od przeciętnej. */
const CHECK_MEASURES: Measure[] = [(t, size, w) => approxMeasure(t, size, w) * 0.9, approxMeasure, safeMeasure];

/** Liczba w kodzie sceny: polski przecinek, bez zbędnych zer. */
export const codeNumber = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");

/** Zapisuje scenę jako kod (tak pisze go AI). parseScene(printScene(s)) daje z powrotem tę samą scenę. */
export function printScene(s: SceneSpec): string {
  const lines = [`rodzaj: ${SCENE_KINDS[s.kind].code}`, `czas: ${codeNumber(s.duration)}`];
  const title = (t?: string) => {
    if (t) lines.push(`tytuł: ${t}`);
  };
  switch (s.kind) {
    case "plansza":
      title(s.title);
      if (s.subtitle) lines.push(`podtytuł: ${s.subtitle}`);
      break;
    case "punkty":
    case "schemat":
      title(s.title);
      s.items.forEach((it) => lines.push(`- ${it}`));
      break;
    case "kroki":
      title(s.title);
      s.steps.forEach((st) => lines.push(`- ${st.text}${st.note ? ` | ${st.note}` : ""}`));
      break;
    case "os-czasu":
      title(s.title);
      s.events.forEach((e) => lines.push(`- ${e.date} | ${e.label}`));
      break;
    case "wykres": {
      title(s.title);
      // Dokładne wielokrotności π piszemy jak w zeszycie: „-2π..2π”, „punkt: π/2; 1”.
      const xCode = (v: number) => (xAxisMode(s.fn) !== "deg" && piText(v, "-")) || codeNumber(v);
      lines.push(`funkcja: ${s.fn}`, `x: ${xCode(s.x[0])}..${xCode(s.x[1])}`);
      if (s.y) lines.push(`y: ${codeNumber(s.y[0])}..${codeNumber(s.y[1])}`);
      s.points.forEach((p) => lines.push(`punkt: ${xCode(p.x)}; ${codeNumber(p.y)}${p.label ? ` | ${p.label}` : ""}`));
      break;
    }
    case "pytanie":
      lines.push(`pytanie: ${s.question}`);
      s.options.forEach((o) => lines.push(`- ${o}`));
      lines.push(`odpowiedź: ${LETTERS[s.answer]}`);
      break;
  }
  if (s.caption) lines.push(`napis: ${s.caption}`);
  return lines.join("\n");
}
