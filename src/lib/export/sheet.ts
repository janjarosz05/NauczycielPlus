/**
 * Jeden neutralny model arkusza, z którego powstaje i PDF, i DOCX.
 * Do arkusza trafiają wyłącznie zadania, o których zdecydował nauczyciel.
 */
import { gradeTable, pointRange, pointStep, thresholdText, type GradeRow, type GradeStep } from "../exams/grades";
import { filledOptions, keyText, LETTERS } from "../exams/draft";
import { draftFor, keptItems, sumPoints } from "../exams/ops";
import { plPoints } from "../pl";
import type { Exam, TaskType } from "../types";
import { resolveSheetStyle, type SheetStyleId } from "./sheetStyle";

export interface SheetTask {
  no: number;
  type: TaskType;
  content: string;
  options?: string[];
  points: number;
}

export interface SheetKeyRow {
  no: number;
  content: string;
  answer: string;
  points: number;
}

export type Group = "A" | "B";

export interface SheetModel {
  title: string;
  subtitle: string;
  /** Grupa, dla której jest ten arkusz. Brak pola: klasówka ma jedną grupę i nic o grupach nie drukujemy. */
  group?: Group;
  instructions: string;
  durationMin: number | null;
  totalPoints: number;
  tasks: SheetTask[];
  key: SheetKeyRow[];
  /** Skala ocen w punktach tej klasówki, drukowana pod kluczem. Brak pola: bez skali. */
  grades?: { rows: GradeRow[]; step: number };
  /** Styl wydruku arkusza dla ucznia: wybrany przy klasówce albo domyślny z profilu. */
  style: SheetStyleId;
}

/**
 * Który plik: arkusz dla ucznia, klucz odpowiedzi albo arkusz w wersji dostosowanej
 * (te same zadania i klucz, inny układ: większe pismo, ramki, jasne polecenia, więcej miejsca).
 */
export type SheetVariant = "uczen" | "klucz" | "dostosowany";

export interface SheetOptions {
  /** Dla której grupy budujemy arkusz (ma znaczenie tylko w klasówce z grupami A i B). */
  group?: Group;
  /** Skala ocen z profilu nauczyciela. Bez niej klucz nie ma skali. */
  gradeScale?: GradeStep[];
  /** Domyślny styl wydruku z profilu nauczyciela. Liczy się, gdy klasówka nie ma własnego. */
  style?: SheetStyleId;
}

export { LETTERS };

export function buildSheet(exam: Exam, opts: SheetOptions = {}): SheetModel {
  const group: Group | undefined = exam.groupB ? (opts.group ?? "A") : undefined;
  const drafts = keptItems(exam).map((p) => draftFor(p, group ?? "A"));
  const tasks: SheetTask[] = drafts.map((d, i) => ({
    no: i + 1,
    type: d.type,
    content: d.content.trim(),
    options: d.type === "zamkniete" ? filledOptions(d) : undefined,
    points: d.points,
  }));
  const totalPoints = sumPoints(tasks);
  const model: SheetModel = {
    title: exam.title.trim() || "Klasówka",
    subtitle: [exam.subject, exam.level].map((s) => s.trim()).filter(Boolean).join(" · "),
    instructions: exam.instructions.trim(),
    durationMin: exam.durationMin,
    totalPoints,
    tasks,
    key: drafts.map((d, i) => ({ no: i + 1, content: d.content.trim(), answer: keyText(d), points: d.points })),
    style: resolveSheetStyle(exam.sheetStyle, opts.style).id,
  };
  if (group) model.group = group;
  if (opts.gradeScale && exam.gradesInKey !== false && totalPoints > 0) {
    const step = pointStep(tasks.map((t) => t.points));
    model.grades = { rows: gradeTable(opts.gradeScale, totalPoints, step), step };
  }
  return model;
}

/** Wiersze skali ocen do tabeli w kluczu: ocena, próg, punkty. */
export function gradeLines(m: SheetModel): [string, string, string][] {
  const rows = m.grades?.rows ?? [];
  return rows.map((r, i) => [r.label, thresholdText(rows, i), pointRange(r)]);
}

/** Dopisek pod skalą: z czego jest liczona i których ocen nie da się dostać przy tej liczbie punktów. */
export function gradeNote(m: SheetModel): string {
  if (!m.grades) return "";
  const lost = m.grades.rows.filter((r) => !r.reachable).map((r) => r.label);
  return [
    `Razem ${plPoints(m.totalPoints)} pkt. Ocena należy się od pełnego progu, przedziały liczone co ${plPoints(m.grades.step)} pkt.`,
    lost.length ? `Przy tej liczbie punktów nie da się uzyskać oceny: ${lost.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Dopisek o grupie do tytułów i stopek: „ · grupa B” albo nic. */
/** Kropki do wpisania odpowiedzi: przy większym piśmie jest ich mniej, żeby linia miała tę samą długość. */
export const dots = (count: number, fontSize: number) => ".".repeat(Math.round((count * 11) / fontSize));

export const groupSuffix = (m: SheetModel) => (m.group ? ` · grupa ${m.group}` : "");

/**
 * Linia z informacjami pod tytułem, np. "Biologia · 7 klasa · Czas: 45 min · Razem: 12 pkt".
 * Bez czasu (`time: false`) w wersji dostosowanej: o wydłużonym czasie decyduje nauczyciel.
 */
export function metaLine(m: SheetModel, { time = true }: { time?: boolean } = {}): string {
  return [m.subtitle, time && m.durationMin ? `Czas: ${m.durationMin} min` : "", `Razem: ${plPoints(m.totalPoints)} pkt`]
    .filter(Boolean)
    .join(" · ");
}

const PL: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };

/** Bezpieczna nazwa pliku: "Klasówka: Fotosynteza 7b" -> "klasowka-fotosynteza-7b". */
export function fileBaseName(title: string, fallback = "klasowka"): string {
  const base = title
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => PL[c])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base || fallback;
}

export function fileName(m: SheetModel, variant: SheetVariant, ext: "pdf" | "docx"): string {
  const group = m.group ? `-grupa-${m.group.toLowerCase()}` : "";
  const suffix = variant === "klucz" ? "-klucz" : variant === "dostosowany" ? "-dostosowany" : "";
  return `${fileBaseName(m.title)}${group}${suffix}.${ext}`;
}

/** Krótki fragment treści zadania do klucza odpowiedzi. */
export function excerpt(text: string, max = 90): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? oneLine.slice(0, max - 1).trimEnd() + "…" : oneLine;
}
