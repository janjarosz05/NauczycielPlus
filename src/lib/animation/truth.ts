/**
 * Strażnik prawdy: logika, która czyta scenę napisaną przez AI i mówi nauczycielowi,
 * co sprawdziła i się zgadza, co się nie zgadza i czego sprawdzić nie umie.
 *
 * Parser (code.ts) pilnuje formy: czy kod da się narysować. Strażnik pilnuje treści:
 * czy punkt leży na wykresie, czy kroki równania wynikają z siebie, czy rachunek w quizie
 * ma dobrą odpowiedź, czy daty stoją po kolei. Niczego nie poprawia i niczego nie blokuje.
 * Decyzję zawsze podejmuje nauczyciel.
 */
import { angleText, xAxisMode } from "./angles";
import { plNumber, type Check } from "./checks";
import { checkChronology } from "./dates";
import { checkSteps } from "./equations";
import { parseExpr, prettyFormula } from "./expr";
import { checkQuiz } from "./quizmath";
import { autoRange } from "./render";
import type { SceneSpec, WykresScene } from "./scene";

export type { Check, CheckStatus } from "./checks";

const ok = (ref: string, message: string): Check => ({ status: "ok", ref, message });
const problem = (ref: string, message: string): Check => ({ status: "problem", ref, message });
const unverified = (ref: string, message: string): Check => ({ status: "unverified", ref, message });

/** Punkty wykresu: czy leżą na krzywej i czy zgadzają się z opisem („miejsce zerowe”, „maksimum”…). */
function checkGraph(s: WykresScene): Check[] {
  const parsed = parseExpr(s.fn);
  if (!parsed.ok) return [];
  const f = parsed.fn;
  const [lo, hi] = s.y ?? autoRange(f, s.x);
  // Pół procenta wysokości wykresu: mniejszej różnicy na rysunku i tak nie widać.
  const tol = Math.max(1e-9, (hi - lo) * 0.005);
  const h = (s.x[1] - s.x[0]) / 400;
  const name = `y = ${prettyFormula(s.fn)}`;
  const mode = xAxisMode(s.fn);
  const xText = (v: number) => angleText(v, mode, plNumber);
  const out: Check[] = [];

  s.points.forEach((p, i) => {
    const ref = `point:${i}`;
    const at = `(${xText(p.x)}; ${plNumber(p.y)})`;
    const y = f(p.x);
    if (!Number.isFinite(y)) {
      out.push(problem(ref, `Punkt ${at}: funkcja ${name} nie ma wartości dla x = ${xText(p.x)}.`));
      return;
    }
    if (Math.abs(y - p.y) > tol) {
      out.push(
        problem(ref, `Punkt ${at} nie leży na wykresie ${name}: dla x = ${xText(p.x)} wychodzi y = ${plNumber(y)}.`),
      );
      return;
    }
    out.push(ok(ref, `Punkt ${at} leży na wykresie.`));

    const label = (p.label ?? "").toLowerCase();
    if (!label) return;
    if (/miejsce zerowe|przecięcie z osią (x|ox)/.test(label) && Math.abs(p.y) > tol) {
      out.push(problem(ref, `Punkt ${at} ma opis „${p.label}”, ale nie leży na osi x (y nie jest równe 0).`));
    }
    if (/przecięcie z osią (y|oy)/.test(label) && Math.abs(p.x) > 1e-9) {
      out.push(problem(ref, `Punkt ${at} ma opis „${p.label}”, ale nie leży na osi y (x nie jest równe 0).`));
    }
    const left = f(p.x - h);
    const right = f(p.x + h);
    if (Number.isFinite(left) && Number.isFinite(right)) {
      const isMax = left <= y + 1e-9 && right <= y + 1e-9;
      const isMin = left >= y - 1e-9 && right >= y - 1e-9;
      if (/maksimum/.test(label) && !isMax) {
        out.push(problem(ref, `Punkt ${at} ma opis „${p.label}”, ale obok wykres idzie wyżej, więc to nie jest maksimum.`));
      } else if (/minimum/.test(label) && !isMin) {
        out.push(problem(ref, `Punkt ${at} ma opis „${p.label}”, ale obok wykres idzie niżej, więc to nie jest minimum.`));
      } else if (/wierzchołek/.test(label) && !isMax && !isMin) {
        out.push(problem(ref, `Punkt ${at} ma opis „${p.label}”, ale wykres w tym miejscu nie zawraca.`));
      }
    }
  });
  return out;
}

/** Czego strażnik nie sprawdza w danym rodzaju sceny: wiedza w zwykłym tekście. */
const FACTS: Partial<Record<SceneSpec["kind"], string>> = {
  punkty: "Treść punktów to wiedza, której aplikacja nie sprawdza. Przeczytaj ją przed akceptacją.",
  schemat: "Treść i kolejność etapów to wiedza, której aplikacja nie sprawdza. Przeczytaj je przed akceptacją.",
  "os-czasu": "Czy daty pasują do wydarzeń, aplikacja nie wie. To sprawdź samodzielnie.",
};

const cache = new WeakMap<SceneSpec, Check[]>();

/** Wszystkie sprawdzenia jednej sceny. Wynik jest zapamiętany dla tego samego obiektu sceny. */
export function checkScene(s: SceneSpec): Check[] {
  const hit = cache.get(s);
  if (hit) return hit;
  let out: Check[];
  switch (s.kind) {
    case "wykres":
      out = checkGraph(s);
      break;
    case "kroki":
      out = checkSteps(s.steps);
      break;
    case "os-czasu":
      out = checkChronology(s.events);
      break;
    case "pytanie":
      out = checkQuiz(s);
      break;
    default:
      out = [];
  }
  const facts = FACTS[s.kind];
  if (facts) out = [...out, unverified("scene", facts)];
  cache.set(s, out);
  return out;
}

/** Ile sprawdzeń ma każdy wynik. */
export function countChecks(checks: Check[]): Record<Check["status"], number> {
  const n = { ok: 0, problem: 0, unverified: 0 };
  for (const c of checks) n[c.status]++;
  return n;
}
