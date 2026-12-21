/**
 * Skala ocen: progi procentowe, które nauczyciel ustawia w profilu, przeliczone na punkty
 * konkretnej klasówki. To zwykły rachunek, bez AI.
 *
 * Progi domyślne to przykład, a nie norma: każda szkoła zapisuje własne w statucie,
 * więc nauczyciel wpisuje swoje w profilu.
 */

import { plPoints } from "../pl";

export interface GradeStep {
  /** Nazwa oceny, tak jak ma być w kluczu: „dostateczny (3)”, „4+”, „zal.”. */
  label: string;
  /** Od ilu procent punktów jest ta ocena. Najniższa ocena zawsze od 0. */
  from: number;
}

/** Przykładowa skala szkolna 1–6. Nauczyciel zmienia ją w profilu. */
export const DEFAULT_GRADE_SCALE: GradeStep[] = [
  { label: "niedostateczny (1)", from: 0 },
  { label: "dopuszczający (2)", from: 30 },
  { label: "dostateczny (3)", from: 50 },
  { label: "dobry (4)", from: 75 },
  { label: "bardzo dobry (5)", from: 90 },
  { label: "celujący (6)", from: 100 },
];

export const MAX_GRADES = 12;

/**
 * Błędy skali, po polsku dla nauczyciela. Pusta lista: skala jest poprawna.
 * Wymagamy co najmniej dwóch ocen, nazw, progów od 0 do 100 i progów rosnących.
 */
export function scaleProblems(scale: GradeStep[]): string[] {
  const out: string[] = [];
  if (scale.length < 2) out.push("Skala potrzebuje co najmniej dwóch ocen.");
  if (scale.length > MAX_GRADES) out.push(`Skala może mieć najwyżej ${MAX_GRADES} ocen.`);
  scale.forEach((g, i) => {
    const name = g.label.trim() ? `„${g.label.trim()}”` : `nr ${i + 1}`;
    if (!g.label.trim()) out.push(`Ocena nr ${i + 1} nie ma nazwy.`);
    if (!Number.isFinite(g.from) || g.from < 0 || g.from > 100) out.push(`Próg oceny ${name} musi być od 0 do 100%.`);
    else if (i === 0 && g.from !== 0) out.push(`Najniższa ocena (${name}) musi zaczynać się od 0%.`);
    else if (i > 0 && g.from <= scale[i - 1].from) {
      out.push(`Próg oceny ${name} musi być wyższy niż próg poprzedniej oceny (${scale[i - 1].from}%).`);
    }
  });
  return out;
}

/** Skala z zapisanych danych: gdy czegoś brakuje albo jest błędna, wraca skala domyślna. */
export function reviveScale(raw: unknown): GradeStep[] {
  if (!Array.isArray(raw)) return DEFAULT_GRADE_SCALE;
  const scale: GradeStep[] = [];
  for (const g of raw) {
    if (!g || typeof g !== "object") return DEFAULT_GRADE_SCALE;
    const { label, from } = g as Record<string, unknown>;
    if (typeof label !== "string" || typeof from !== "number") return DEFAULT_GRADE_SCALE;
    scale.push({ label, from });
  }
  return scaleProblems(scale).length ? DEFAULT_GRADE_SCALE : scale;
}

export interface GradeRow {
  label: string;
  /** Próg w procentach. */
  from: number;
  /** Najmniej punktów na tę ocenę. */
  min: number;
  /** Najwięcej punktów na tę ocenę. */
  max: number;
  /** false: przy tej liczbie punktów tej oceny nie da się dostać (przedział jest pusty). */
  reachable: boolean;
}

const STEPS = [1, 0.5, 0.25, 0.1, 0.05];

/** Co ile punktów liczymy przedziały: co 1, a gdy klasówka ma ułamki punktów, co największy krok, który je dzieli. */
export function pointStep(points: number[]): number {
  const fits = (step: number) => points.every((p) => Math.abs(p / step - Math.round(p / step)) < 1e-6);
  return STEPS.find(fits) ?? 0.01;
}

/**
 * Skala w punktach dla klasówki o sumie `total`. Ocena należy się od pełnego progu:
 * przy 20 pkt i progu 30% potrzeba 6 pkt, a przy 21 pkt już 7 (6 pkt to 28,6%).
 * Pusta lista, gdy klasówka nie ma punktów.
 */
export function gradeTable(scale: GradeStep[], total: number, step = 1): GradeRow[] {
  if (!(total > 0) || scale.length === 0) return [];
  const mins = scale.map((g) => Math.max(0, Math.ceil((total * g.from) / 100 / step - 1e-9) * step));
  return scale.map((g, i) => {
    const min = mins[i];
    const max = i === scale.length - 1 ? total : mins[i + 1] - step;
    return { label: g.label, from: g.from, min, max, reachable: max >= min - 1e-9 };
  });
}

/** Przedział punktów do tabeli: „6–9”, „20”, a dla oceny nieosiągalnej „—”. */
export function pointRange(row: GradeRow): string {
  if (!row.reachable) return "—";
  return Math.abs(row.max - row.min) < 1e-9 ? plPoints(row.min) : `${plPoints(row.min)}–${plPoints(row.max)}`;
}

/** Próg słowami: „poniżej 30%” dla najniższej oceny, „od 30%” dla pozostałych. */
export function thresholdText(rows: Pick<GradeRow, "from">[], i: number): string {
  if (i === 0) return rows.length > 1 ? `poniżej ${plPoints(rows[1].from)}%` : "od 0%";
  return `od ${plPoints(rows[i].from)}%`;
}
