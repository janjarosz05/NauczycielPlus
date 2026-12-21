/**
 * Właściwości silnika i języka scen na losowych scenach.
 * Generator jest deterministyczny (ziarno PRNG), więc każdy przebieg sprawdza te same sceny.
 * Każda właściwość zbiera wszystkie naruszenia i wypisuje je naraz w komunikacie błędu.
 */
import { describe, expect, it } from "vitest";
import { codeNumber, parseScene, printScene } from "./code";
import { approxMeasure, H, layoutProblems, minDuration, renderScene, W, type Measure, type Op } from "./render";
import { LETTERS, LIMITS, SCENE_KINDS, type SceneKind, type SceneSpec } from "./scene";
import { FILM_STYLES } from "./styles";

// ---------- Losowanie (PRNG mulberry32) ----------

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const chance = (r: Rng, p: number) => r() < p;
const rep = <T>(n: number, f: () => T): T[] => Array.from({ length: n }, f);
const maybe = (r: Rng, p: number, line: () => string): string[] => (chance(r, p) ? [line()] : []);

/** Najdłuższe teksty z code.ts (MAX tam nie jest eksportowane, więc przepisujemy wartości). */
const MAXL = {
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

const WORDS = [
  "zieleń", "rośliny", "światło", "żaba", "łąka", "gęś", "źródło", "Łódź", "chłodny", "przyroda",
  "fotosynteza", "krążenie", "wilgoć", "mądrość", "ćwiczenie", "błękit", "ułamek", "kształt", "żółw",
  "pięć", "sześć", "wzór", "funkcja", "liczba", "Chrobry", "bitwa", "ąęłńóśźż", "ĄĘŁŃÓŚŹŻ", "2024",
  "12", "3,5", "x", "=", "+", "-", "(a)", "45°", "cm²", "i/lub", "przykład", "a.", "b,",
];
/** Długie wyrazy: sprawdzają łamanie i dopasowanie rozmiaru liter. */
const LONG = [
  "antyjednoczeniowoscią",
  "Konstantynopolitańczykowianie",
  "niekonstytucyjnościowy",
  "przeciwdziałaniem",
  "superprzewodnictwo",
  "dwudziestopięciokrotnie",
];

/** Losowy tekst od bardzo krótkiego po długi (do `max` znaków). Bez „|” i bez nowych linii. */
function text(r: Rng, max: number): string {
  const roll = r();
  const target =
    roll < 0.3 ? int(r, 1, 12) : roll < 0.7 ? int(r, 13, Math.max(13, Math.floor(max / 2))) : int(r, Math.floor(max * 0.6), max);
  let out = "";
  while (out.length < target) {
    const w = chance(r, 0.08) ? pick(r, LONG) : pick(r, WORDS);
    out = out ? `${out} ${w}` : w;
  }
  return out.slice(0, max).trimEnd() || "a";
}

const KIND_WORD: Record<SceneKind, string[]> = {
  plansza: ["plansza", "plansza tytułowa"],
  punkty: ["punkty", "lista"],
  kroki: ["kroki", "rozwiązanie"],
  wykres: ["wykres"],
  schemat: ["schemat", "proces"],
  "os-czasu": ["oś czasu", "os czasu", "linia czasu", "os-czasu"],
  pytanie: ["pytanie", "quiz"],
};
const TITLE_KEYS = ["tytuł", "tytul", "Tytuł"];
const SUB_KEYS = ["podtytuł", "podtytul"];
const ANS_KEYS = ["odpowiedź", "poprawna odpowiedź"];
const DATES = ["966", "1000", "1025", "XIV wiek", "1410", "1569 r.", "1918", "2 w. p.n.e.", "11.11.1918", "1939-09-01", "ok. 1200"];
const FNS = ["2x + 1", "x^2 - 2x - 3", "-x/2 + 3", "sin(x)", "|x|", "x^3", "sqrt(x)", "1/x", "tg(x)", "2^x", "0.5x - 1", "cos(2x)"];
const XR: [number, number][] = [[-5, 5], [-10, 10], [-3, 3], [0, 10], [-2, 8], [-20, 20], [1, 6]];
const YR: [number, number][] = [[-10, 10], [-5, 15], [-20, 20]];

const titleLine = (r: Rng) => `${pick(r, TITLE_KEYS)}: ${text(r, MAXL.title)}`;
const kw = (r: Rng, kind: SceneKind) => `rodzaj: ${pick(r, KIND_WORD[kind])}`;

/** Treść sceny jako linie kodu (bez czasu i bez komentarza). Pierwsza linia to „rodzaj”. */
const GEN: Record<SceneKind, (r: Rng) => string[]> = {
  plansza: (r) => [
    kw(r, "plansza"),
    `${pick(r, TITLE_KEYS)}: ${text(r, MAXL.title)}`,
    ...maybe(r, 0.6, () => `${pick(r, SUB_KEYS)}: ${text(r, MAXL.subtitle)}`),
  ],
  punkty: (r) => [
    kw(r, "punkty"),
    ...maybe(r, 0.5, () => titleLine(r)),
    ...rep(int(r, 1, LIMITS.maxItems), () => `- ${text(r, MAXL.item)}`),
  ],
  kroki: (r) => [
    kw(r, "kroki"),
    ...maybe(r, 0.5, () => titleLine(r)),
    ...rep(
      int(r, 1, LIMITS.maxItems),
      () => `- ${text(r, MAXL.step)}${chance(r, 0.6) ? ` | ${text(r, MAXL.note)}` : ""}`,
    ),
  ],
  wykres: (r) => {
    const xr = pick(r, XR);
    const yr = chance(r, 0.5) ? pick(r, YR) : undefined;
    const lines = [kw(r, "wykres"), ...maybe(r, 0.5, () => titleLine(r)), `funkcja: ${pick(r, FNS)}`, `x: ${xr[0]}..${xr[1]}`];
    if (yr) lines.push(`y: ${yr[0]}..${yr[1]}`);
    const n = int(r, 0, LIMITS.maxPoints);
    for (let i = 0; i < n; i++) {
      const x = int(r, xr[0], xr[1]);
      const y = yr ? int(r, yr[0], yr[1]) : int(r, -8, 8);
      const label = chance(r, 0.6) ? ` | ${text(r, MAXL.pointLabel)}` : "";
      lines.push(`punkt: ${x}; ${y}${label}`);
    }
    return lines;
  },
  schemat: (r) => [
    kw(r, "schemat"),
    ...maybe(r, 0.5, () => titleLine(r)),
    ...rep(int(r, LIMITS.minChain, LIMITS.maxItems), () => `- ${text(r, MAXL.box)}`),
  ],
  "os-czasu": (r) => [
    kw(r, "os-czasu"),
    ...maybe(r, 0.5, () => titleLine(r)),
    ...rep(
      int(r, LIMITS.minChain, LIMITS.maxItems),
      () => `- ${chance(r, 0.3) ? int(r, 1, 2100) : pick(r, DATES)} | ${text(r, MAXL.event)}`,
    ),
  ],
  pytanie: (r) => {
    const n = int(r, LIMITS.minOptions, LIMITS.maxOptions);
    const letter = LETTERS[int(r, 0, n - 1)];
    return [
      kw(r, "pytanie"),
      `pytanie: ${text(r, MAXL.question)}`,
      ...rep(n, () => `- ${text(r, MAXL.option)}`),
      `${pick(r, ANS_KEYS)}: ${chance(r, 0.2) ? letter.toLowerCase() : letter}`,
    ];
  },
};

/** Dopisuje napis i komentarz (na końcu, żeby nie psuć kolejności linii treści). */
function finish(r: Rng, lines: string[]): string[] {
  const out = [...lines];
  if (chance(r, 0.4)) out.push(`napis: ${text(r, MAXL.caption)}`);
  if (chance(r, 0.2)) out.push(`# ${text(r, 30)}`);
  return out;
}

/** Składa kod: pierwsza linia (rodzaj), opcjonalny czas, reszta. */
const assemble = (body: string[], czas: string | null) => [body[0], ...(czas ? [czas] : []), ...body.slice(1)].join("\n");
const flat = (code: string) => code.split("\n").join(" / ");

// ---------- Generowanie i filtrowanie ----------

const KINDS = Object.keys(SCENE_KINDS) as SceneKind[];
const PER_KIND = 70;
const SCALES = [0.9, 0.95, 1, 1.05, 1.1];

interface Sample {
  kind: SceneKind;
  body: string[];
  code: string;
  spec: SceneSpec;
}

const rng = mulberry32(20260412);
const generatedCount = { total: 0 };
const accepted: Sample[] = [];
const acceptedPerKind = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<SceneKind, number>;

for (const kind of KINDS) {
  for (let i = 0; i < PER_KIND; i++) {
    const body = finish(rng, GEN[kind](rng));
    const czas = chance(rng, 0.6)
      ? `czas: ${codeNumber(int(rng, LIMITS.minDuration * 2, LIMITS.maxDuration * 2) / 2)}${chance(rng, 0.25) ? " s" : ""}`
      : null;
    const code = assemble(body, czas);
    generatedCount.total++;
    const r = parseScene(code);
    if (!r.ok) continue;
    acceptedPerKind[kind]++;
    accepted.push({ kind, body, code, spec: r.scene });
  }
}

// ---------- Pomocnicze ----------

/** Referencje tekstów widocznych w danej klatce (ref z render.ts). */
const refsOf = (ops: Op[]) => new Set(ops.flatMap((o) => (o.op === "text" && o.ref ? [o.ref] : [])));

/** Elementy treści, które muszą być w ostatniej klatce sceny (nazwy ref z render.ts). */
function requiredRefs(s: SceneSpec): string[] {
  const out: string[] = [];
  switch (s.kind) {
    case "plansza":
      out.push("title");
      if (s.subtitle) out.push("subtitle");
      break;
    case "punkty":
    case "schemat":
      if (s.title) out.push("title");
      s.items.forEach((_, i) => out.push(`item:${i}`));
      break;
    case "kroki":
      if (s.title) out.push("title");
      s.steps.forEach((st, i) => {
        out.push(`step:${i}`);
        if (st.note) out.push(`note:${i}`);
      });
      break;
    case "wykres":
      out.push("title");
      s.points.forEach((p, i) => {
        if (p.label) out.push(`point:${i}`);
      });
      break;
    case "os-czasu":
      if (s.title) out.push("title");
      s.events.forEach((_, i) => out.push(`date:${i}`, `event:${i}`));
      break;
    case "pytanie":
      out.push("question");
      s.options.forEach((_, i) => out.push(`option:${i}`));
      out.push("answer");
      break;
  }
  if (s.caption) out.push("caption");
  return out;
}

/** Zbiera błędy z pętli i zgłasza je naraz w jednym komunikacie. */
const report = (failures: string[]) => expect(failures, failures.join("\n")).toEqual([]);

// ---------- Testy ----------

describe("właściwości silnika i języka scen (losowe sceny)", () => {
  it("generator daje co najmniej 400 kodów i co najmniej 15 przyjętych scen każdego rodzaju", () => {
    expect(generatedCount.total).toBeGreaterThanOrEqual(400);
    for (const kind of KINDS) expect(acceptedPerKind[kind], `przyjęte: ${kind}`).toBeGreaterThanOrEqual(15);
  });

  it("układ mieści się przy szerokościach czcionki 0,9–1,1 razy przybliżenie", () => {
    const failures: string[] = [];
    for (const { kind, code, spec } of accepted) {
      for (const k of SCALES) {
        const m: Measure = (t, s, w) => approxMeasure(t, s, w) * k;
        for (const p of layoutProblems(spec, m)) {
          failures.push(`[${kind}] miara ×${k} | ${p.kind} w „${p.ref}” | ${flat(code)}`);
        }
      }
    }
    report(failures);
  });

  it("w ostatniej klatce jest cała treść i nic nie jest ucięte", () => {
    const failures: string[] = [];
    for (const { kind, code, spec } of accepted) {
      const ops = renderScene(spec, spec.duration, approxMeasure);
      const shown = refsOf(ops);
      for (const ref of requiredRefs(spec)) {
        if (!shown.has(ref)) failures.push(`[${kind}] brak „${ref}” w ostatniej klatce | ${flat(code)}`);
      }
      for (const o of ops) {
        if (o.op === "text" && o.cut) failures.push(`[${kind}] ucięty tekst „${o.text}” (${o.ref}) | ${flat(code)}`);
      }
    }
    report(failures);
  });

  it("przed końcem (t = czas − 1,2 s) wszystko, co jest w ostatniej klatce, już się pojawiło", () => {
    const failures: string[] = [];
    for (const { kind, code, spec } of accepted) {
      const last = refsOf(renderScene(spec, spec.duration, approxMeasure));
      const t = spec.duration - 1.2;
      const alpha = new Map<string, number>();
      for (const o of renderScene(spec, t, approxMeasure)) {
        if (o.op !== "text" || !o.ref) continue;
        alpha.set(o.ref, Math.max(alpha.get(o.ref) ?? -1, o.alpha ?? 1));
      }
      for (const ref of last) {
        const a = alpha.get(ref) ?? -1;
        const need = ref === "answer" ? 0.99 : 0.25;
        if (a < need) {
          failures.push(`[${kind}] „${ref}” w t=${t.toFixed(1)} ma alfę ${a.toFixed(2)}, potrzeba ≥ ${need} | ${flat(code)}`);
        }
      }
    }
    report(failures);
  });

  it("w każdym stylu ostatnia klatka ma ten sam tekst w tym samym miejscu, więc kontrola miejsca obejmuje wszystkie style", () => {
    // Szeryfowy krój bywa szerszy albo węższy: w obu przypadkach tytuł ma się zmieścić tam, gdzie bezszeryfowy.
    for (const serif of [0.9, 1, 1.15]) {
      const m: Measure = (t, sz, w, isSerif) => approxMeasure(t, sz, w) * (isSerif ? serif : 1);
      const failures: string[] = [];
      for (const { kind, code, spec } of accepted) {
        const texts = (ops: Op[]) => ops.flatMap((o) => (o.op === "text" ? [o] : []));
        const base = texts(renderScene(spec, spec.duration, m));
        for (const st of FILM_STYLES) {
          const now = texts(renderScene(spec, spec.duration, m, undefined, st));
          if (now.length !== base.length) failures.push(`[${kind}] ${st.name}: ${now.length} linii zamiast ${base.length} | ${flat(code)}`);
          now.forEach((o, i) => {
            const b = base[i];
            const same = b && o.text === b.text && o.x === b.x && o.y === b.y && o.align === b.align && (o.alpha ?? 1) === (b.alpha ?? 1) && o.reveal === undefined;
            if (!same) failures.push(`[${kind}] ${st.name}: „${o.text}” stoi inaczej niż w stylu spokojnym | ${flat(code)}`);
            else if (m(o.text, o.size, o.weight, o.serif) > m(b.text, b.size, b.weight) + 0.01) {
              failures.push(`[${kind}] ${st.name}: „${o.text}” jest szersze niż miejsce na nie | ${flat(code)}`);
            }
          });
        }
      }
      report(failures);
    }
  });

  it("w każdym stylu tekst zdąży wejść przed końcem sceny i nie wchodzi na ozdoby przy krawędzi", () => {
    /** Najszersza ozdoba przy krawędzi: podwójna ramka w stylu „Kronika”. */
    const EDGE = 28;
    const failures: string[] = [];
    for (const { kind, code, spec } of accepted) {
      for (const st of FILM_STYLES) {
        for (const o of renderScene(spec, spec.duration - 1.2, approxMeasure, undefined, st)) {
          if (o.op !== "text" || !o.ref) continue;
          if ((o.alpha ?? 1) < 0.25 && o.ref !== "answer") failures.push(`[${kind}] ${st.name}: „${o.text}” jeszcze nie widać | ${flat(code)}`);
        }
        for (const o of renderScene(spec, spec.duration, approxMeasure, undefined, st)) {
          if (o.op !== "text" || !o.ref) continue;
          const w = approxMeasure(o.text, o.size, o.weight);
          const left = o.align === "center" ? o.x - w / 2 : o.align === "right" ? o.x - w : o.x;
          const top = o.baseline === "middle" ? o.y - o.size * 0.6 : o.y;
          if (left < EDGE || left + w > W - EDGE || top < EDGE || top + o.size > H - EDGE) {
            failures.push(`[${kind}] ${st.name}: „${o.text}” wchodzi na ozdobę przy krawędzi | ${flat(code)}`);
          }
        }
      }
    }
    report(failures);
  });

  it("czas: minimum mieści się w scenie, a o pół sekundy mniej parser odrzuca z „Za krótki czas”", () => {
    const failures: string[] = [];
    let shortChecked = 0;
    for (const { kind, body, spec } of accepted) {
      const min = minDuration(spec);
      if (spec.duration < min) failures.push(`[${kind}] czas ${spec.duration} < minimum ${min} | ${flat(assemble(body, null))}`);

      const atMin = parseScene(assemble(body, `czas: ${codeNumber(min)}`));
      if (!atMin.ok) {
        failures.push(`[${kind}] czas = minimum ${codeNumber(min)} odrzucony: ${atMin.errors.map((e) => e.message).join(" ")}`);
      }

      if (min - 0.5 >= LIMITS.minDuration) {
        shortChecked++;
        const short = parseScene(assemble(body, `czas: ${codeNumber(min - 0.5)}`));
        const msgs = short.ok ? [] : short.errors.map((e) => e.message);
        if (short.ok || !msgs.some((m) => m.includes("Za krótki czas"))) {
          failures.push(`[${kind}] czas ${codeNumber(min - 0.5)} (minimum ${codeNumber(min)}) nie dał „Za krótki czas” | ${short.ok ? "przyjęty" : msgs.join(" ")}`);
        }
      }
    }
    expect(shortChecked, "sprawdzone granice poniżej minimum").toBeGreaterThan(0);
    report(failures);
  });

  it("printScene czyta się z powrotem jako ta sama scena", () => {
    const failures: string[] = [];
    for (const { kind, spec } of accepted) {
      const printed = printScene(spec);
      const back = parseScene(printed);
      if (!back.ok) {
        failures.push(`[${kind}] nie czyta się: ${back.errors.map((e) => e.message).join(" ")} | ${flat(printed)}`);
        continue;
      }
      try {
        expect(back.scene).toEqual(spec);
      } catch {
        failures.push(`[${kind}] różni się po powrocie | ${flat(printed)}`);
      }
    }
    report(failures);
  });

  it("parseScene zwraca ten sam wynik przy powtórnym wywołaniu (pamięć podręczna)", () => {
    const failures: string[] = [];
    for (const { kind, code } of accepted) {
      const first = parseScene(code);
      const second = parseScene(code);
      try {
        expect(second).toEqual(first);
      } catch {
        failures.push(`[${kind}] dwa wywołania dają różne wyniki | ${flat(code)}`);
      }
    }
    report(failures);
  });
});
