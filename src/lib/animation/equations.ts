/**
 * Strażnik kroków rozwiązania (scena „kroki”): sprawdza, czy każdy krok wynika z poprzedniego.
 *
 * Niczego nie poprawia i niczego nie blokuje. Sprawdza:
 * - rachunki bez x („3 · 4 + 2 = 12 + 2 = 14”),
 * - przekształcenia wzoru w x („(x + 1)² = x² + 2x + 1”), porównując wartości w kilku punktach,
 * - równania w x: czy kolejne kroki mają ten sam zbiór rozwiązań.
 * Kroków, których nie umie policzyć (opis słowny, nierówności, funkcje okresowe), nie ocenia,
 * tylko zgłasza jako „unverified”.
 */

import { plNumber, type Check } from "./checks";
import { parseExpr, type Fn } from "./expr";
import type { Step } from "./scene";

/** Zbiór rozwiązań równania: każda liczba, żadna albo lista pierwiastków. */
export type Solutions = { kind: "all" } | { kind: "none" } | { kind: "roots"; roots: number[] };

/** Punkty, w których porównujemy wzory. Najpierw liczby całkowite, bo najłatwiej je pokazać nauczycielowi. */
const SAMPLES = [1, -1, 2, -2, 0.4, -0.6, 1.7, 3.2, -2.1, 5.9, -7.3, 11.3, -4.5, 2.6, 8.8];

/** Kandydaci na pierwiastki: wielokrotności 1/120 z [−60, 60] i liczby całkowite z [−1000, 1000]. */
const CANDIDATES: number[] = (() => {
  const out: number[] = [];
  for (let n = -1000; n < -60; n++) out.push(n);
  for (let k = -7200; k <= 7200; k++) out.push(k / 120);
  for (let n = 61; n <= 1000; n++) out.push(n);
  return out;
})();

/** Powyżej tylu pierwiastków to pewnie funkcja okresowa, np. sin x = 0. */
const MAX_ROOTS = 50;
/** Pierwiastki bliżej siebie niż to uznajemy za jeden. */
const ROOT_MERGE = 1e-6;

/** Równe z tolerancją względną 1e-9. */
const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Wzór w postaci do pokazania nauczycielowi: obcięte spacje, minus i kropka mnożenia jak w podręczniku. */
const show = (s: string) => s.trim().replace(/-/g, "−").replace(/\*/g, "·");

/** Czy tekst zawiera niewielką literę x jako zmienną (a nie część słowa, jak w „exp”). */
const hasX = (s: string) => /(^|[^a-ząćęłńóśźż])x/.test(s.toLowerCase());

/** Rozwiązuje równanie L = R (f = L − R). Zwraca null, gdy nie da się tego policzyć. */
export function solveEquation(left: string, right: string): Solutions | null {
  const l = parseExpr(left);
  const r = parseExpr(right);
  if (!l.ok || !r.ok) return null;
  return solveFns(l.fn, r.fn);
}

function solveFns(L: Fn, R: Fn): Solutions | null {
  const xs: number[] = [];
  const fs: number[] = []; // f = L − R, a NaN tam, gdzie L albo R nie są skończone
  const roots: number[] = [];
  let count = 0;
  for (const x of CANDIDATES) {
    const a = L(x);
    const b = R(x);
    xs.push(x);
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      fs.push(NaN);
      continue;
    }
    count++;
    fs.push(a - b);
    if (same(a, b)) roots.push(x);
  }
  if (count === 0) return null;
  // Prawie wszędzie równe: każda liczba jest rozwiązaniem.
  if (count >= 50 && roots.length >= count * 0.98) return { kind: "all" };

  // Zmiana znaku między sąsiednimi punktami: szukamy pierwiastka połowieniem.
  const found = [...roots];
  for (let i = 0; i + 1 < xs.length; i++) {
    const fa = fs[i];
    const fb = fs[i + 1];
    if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb >= 0) continue;
    const root = bisect(L, R, xs[i], xs[i + 1]);
    if (root !== null) found.push(root);
  }

  found.sort((p, q) => p - q);
  const merged: number[] = [];
  for (const v of found) {
    const last = merged[merged.length - 1];
    if (last === undefined || v - last >= ROOT_MERGE) merged.push(v);
  }
  if (merged.length === 0) return { kind: "none" };
  if (merged.length > MAX_ROOTS) return null;
  return { kind: "roots", roots: merged };
}

/** Połowienie między a i b, gdzie f zmienia znak. Zwraca null dla bieguna (np. 1/x). */
function bisect(L: Fn, R: Fn, a: number, b: number): number | null {
  let lo = a;
  let hi = b;
  const signLo = Math.sign(L(lo) - R(lo));
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const l = L(mid);
    const r = R(mid);
    if (!Number.isFinite(l) || !Number.isFinite(r)) return null;
    if (Math.sign(l - r) === signLo) lo = mid;
    else hi = mid;
  }
  const x = (lo + hi) / 2;
  const l = L(x);
  const r = R(x);
  return Number.isFinite(l) && Number.isFinite(r) && same(l, r) ? x : null;
}

/** Zbiór rozwiązań zapisany słowami albo jako „x = 2 lub x = −2”, albo null. */
function parseSolutionWords(t: string): Solutions | null {
  const low = t.toLowerCase();
  if (/^(brak rozwiązań|równanie sprzeczne|x ∈ ∅)$/.test(low)) return { kind: "none" };
  if (/^(x ∈ (r|ℝ)|nieskończenie wiele rozwiązań)$/.test(low)) return { kind: "all" };
  if (!/\slub\s/.test(low)) return null;
  const roots: number[] = [];
  for (const part of t.split(/\s+lub\s+/i)) {
    const m = /^x\s*=\s*(.+)$/i.exec(part.trim());
    if (!m || hasX(m[1])) return null;
    const r = parseExpr(m[1]);
    if (!r.ok) return null;
    const v = r.fn(0);
    if (!Number.isFinite(v)) return null;
    if (!roots.some((q) => same(q, v))) roots.push(v);
  }
  return { kind: "roots", roots: roots.sort((p, q) => p - q) };
}

type Item =
  | { kind: "skip"; breaksChain: boolean }
  | { kind: "sol"; sol: Solutions }
  | { kind: "arith"; texts: string[]; values: number[] }
  | { kind: "chain"; texts: string[]; fns: Fn[] }
  | { kind: "lone"; text: string; fn: Fn };

const SKIP: Item = { kind: "skip", breaksChain: false };

function parseAll(texts: string[]): Fn[] | null {
  const out: Fn[] = [];
  for (const t of texts) {
    const r = parseExpr(t);
    if (!r.ok) return null;
    out.push(r.fn);
  }
  return out;
}

/** Rozpoznaje, czym jest krok. Wszystko, czego nie umie policzyć, dostaje „skip”. */
function classify(raw: string): Item {
  // Szkolny dopisek do przekształcenia („2x + 3 = 11 / −3”, „4x = 8 /:4”) to nie dzielenie: odcinamy go.
  const t = raw
    .trim()
    .replace(/[.,]\s*$/, "")
    .replace(/\s+\/\s*[−\-+·*×:÷]\s*[^=/]*$/, "")
    .trim();
  if (!t || /[<>≤≥≠]/.test(t)) return SKIP;

  const words = parseSolutionWords(t);
  if (words) return { kind: "sol", sol: words };
  if (t.includes("∈")) return SKIP;

  const texts = t.split("=").map((s) => s.trim());
  if (texts.length === 1) {
    const r = parseExpr(t);
    return r.ok ? { kind: "lone", text: show(t), fn: r.fn } : SKIP;
  }

  const fns = parseAll(texts);
  if (!fns) return SKIP;

  if (texts.length === 2 && hasX(t)) {
    const sol = solveFns(fns[0], fns[1]);
    return sol ? { kind: "sol", sol } : { kind: "skip", breaksChain: true };
  }
  if (hasX(t)) return { kind: "chain", texts, fns };

  const values = fns.map((f) => f(0));
  if (values.some((v) => !Number.isFinite(v))) return SKIP;
  return { kind: "arith", texts, values };
}

type Cmp = { kind: "same" } | { kind: "unknown" } | { kind: "diff"; x: number; a: number; b: number };

/** Porównuje dwa wzory w punktach próbnych, pomijając punkty, w których któryś nie jest liczbą. */
function compareFns(f: Fn, g: Fn): Cmp {
  let comparable = 0;
  for (const x of SAMPLES) {
    const a = f(x);
    const b = g(x);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    comparable++;
    if (!same(a, b)) return { kind: "diff", x, a, b };
  }
  return comparable > 0 ? { kind: "same" } : { kind: "unknown" };
}

const ok = (ref: string, message: string): Check => ({ status: "ok", ref, message });
const problem = (ref: string, message: string): Check => ({ status: "problem", ref, message });

function checkArith(texts: string[], values: number[], n: number, ref: string): Check {
  for (let j = 1; j < values.length; j++) {
    const a = values[j - 1];
    const b = values[j];
    if (!same(a, b)) {
      return problem(
        ref,
        `Krok ${n}: rachunek się nie zgadza: ${show(texts[j - 1])} to ${plNumber(a)}, a nie ${plNumber(b)}.`,
      );
    }
  }
  return ok(ref, `Krok ${n}: rachunek się zgadza (${plNumber(values[0])}).`);
}

/** Przekształcenie wzoru w x: każda para sąsiednich części musi być tym samym wzorem. null = nie da się sprawdzić. */
function checkChain(texts: string[], fns: Fn[], n: number, ref: string): Check | null {
  let unknown = false;
  for (let j = 1; j < fns.length; j++) {
    const c = compareFns(fns[j - 1], fns[j]);
    if (c.kind === "diff") {
      return problem(
        ref,
        `Krok ${n}: ${show(texts[j - 1])} i ${show(texts[j])} to nie to samo (dla x = ${plNumber(c.x)}: ${plNumber(c.a)} i ${plNumber(c.b)}).`,
      );
    }
    if (c.kind === "unknown") unknown = true;
  }
  return unknown ? null : ok(ref, `Krok ${n}: wszystkie części tego przekształcenia są tym samym wzorem.`);
}

const lostMsg = (ref: string, r: number, p: number, n: number): Check =>
  problem(ref, `Krok ${n}: zgubione rozwiązanie x = ${plNumber(r)} (spełnia krok ${p}, a nie spełnia kroku ${n}).`);

const addedMsg = (ref: string, r: number, p: number, n: number): Check =>
  problem(
    ref,
    `Krok ${n}: nowe rozwiązanie x = ${plNumber(r)}, którego nie ma w kroku ${p}. Sprawdź to przekształcenie.`,
  );

/** Porównuje zbiory rozwiązań kroku p (wcześniejszego) i n (późniejszego). */
function compareSolutions(a: Solutions, b: Solutions, p: number, n: number, ref: string): Check[] {
  if (a.kind === "none" && b.kind === "none") return [ok(ref, `Krok ${n} wynika z kroku ${p} (oba bez rozwiązań).`)];
  if (a.kind === "all" && b.kind === "all") {
    return [ok(ref, `Krok ${n} wynika z kroku ${p} (oba prawdziwe dla każdego x).`)];
  }
  if (a.kind === "roots" && b.kind === "roots") {
    const lost = a.roots.filter((r) => !b.roots.some((s) => Math.abs(r - s) < ROOT_MERGE));
    const added = b.roots.filter((s) => !a.roots.some((r) => Math.abs(r - s) < ROOT_MERGE));
    if (lost.length === 0 && added.length === 0) {
      const label = b.roots.length === 1 ? "rozwiązanie" : "rozwiązania";
      const list = b.roots.map((r) => `x = ${plNumber(r)}`).join(" lub ");
      return [ok(ref, `Krok ${n} wynika z kroku ${p} (${label}: ${list}).`)];
    }
    return [...lost.map((r) => lostMsg(ref, r, p, n)), ...added.map((r) => addedMsg(ref, r, p, n))];
  }
  if (a.kind === "roots" && b.kind === "none") return a.roots.map((r) => lostMsg(ref, r, p, n));
  if (a.kind === "none" && b.kind === "roots") return b.roots.map((r) => addedMsg(ref, r, p, n));
  if (a.kind === "all") {
    return [problem(ref, `Krok ${n}: równanie z kroku ${p} jest prawdziwe dla każdego x, a w kroku ${n} już nie. Sprawdź to przekształcenie.`)];
  }
  return [problem(ref, `Krok ${n}: równanie jest prawdziwe dla każdego x, a w kroku ${p} nie. Sprawdź to przekształcenie.`)];
}

/** Etykieta pominiętych kroków: „Krok 1”, „Kroki 1 i 4”, „Kroki 1, 3 i 4”. */
function skippedLabel(ns: number[]): string {
  if (ns.length === 1) return `Krok ${ns[0]}`;
  const last = ns[ns.length - 1];
  return `Kroki ${ns.slice(0, -1).join(", ")} i ${last}`;
}

/**
 * Sprawdza kroki rozwiązania. Zwraca wyniki w kolejności kroków, a na końcu jedną zbiorczą pozycję
 * o krokach, których strażnik nie umiał sprawdzić.
 */
export function checkSteps(steps: Step[]): Check[] {
  const out: Check[] = [];
  const skipped: number[] = [];
  // Poprzedni krok z równaniem (pomijamy kroki innego rodzaju między nimi).
  let prevSol: { n: number; sol: Solutions } | null = null;
  // Poprzedni krok będący samym wzorem.
  let prevLone: { n: number; text: string; fn: Fn } | null = null;

  for (const [i, step] of steps.entries()) {
    const n = i + 1;
    const ref = `step:${i}`;
    const item = classify(step.text);
    switch (item.kind) {
      case "skip":
        skipped.push(n);
        if (item.breaksChain) prevSol = null;
        break;
      case "sol":
        if (prevSol) out.push(...compareSolutions(prevSol.sol, item.sol, prevSol.n, n, ref));
        prevSol = { n, sol: item.sol };
        break;
      case "arith":
        out.push(checkArith(item.texts, item.values, n, ref));
        break;
      case "chain": {
        const c = checkChain(item.texts, item.fns, n, ref);
        if (c) out.push(c);
        else skipped.push(n);
        break;
      }
      case "lone": {
        if (prevLone) {
          const c = compareFns(prevLone.fn, item.fn);
          if (c.kind === "diff") {
            out.push(
              problem(
                ref,
                `Krok ${n}: ${prevLone.text} i ${item.text} to nie to samo (dla x = ${plNumber(c.x)}: ${plNumber(c.a)} i ${plNumber(c.b)}).`,
              ),
            );
          } else if (c.kind === "same") {
            out.push(ok(ref, `Krok ${n} to ten sam wzór co krok ${prevLone.n}.`));
          } else {
            skipped.push(n);
          }
        }
        prevLone = { n, text: item.text, fn: item.fn };
        break;
      }
    }
  }

  if (skipped.length > 0) {
    out.push({
      status: "unverified",
      ref: "scene",
      message: `${skippedLabel(skipped)} aplikacja pominęła: to opis słowny albo zapis, którego nie umie policzyć.`,
    });
  }
  return out;
}
