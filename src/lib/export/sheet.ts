/**
 * Jeden neutralny model arkusza, z którego powstaje i PDF, i DOCX.
 * Do arkusza trafiają wyłącznie zadania, o których zdecydował nauczyciel.
 */
import { keptItems } from "../exams/ops";
import type { Exam, TaskType } from "../types";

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

export interface SheetModel {
  title: string;
  subtitle: string;
  instructions: string;
  durationMin: number | null;
  totalPoints: number;
  tasks: SheetTask[];
  key: SheetKeyRow[];
}

export type SheetVariant = "uczen" | "klucz";

export const LETTERS = "ABCDEFGHIJ";

/** Ile linijek do pisania zostawić pod zadaniem. */
export function answerLines(type: TaskType): number {
  if (type === "otwarte") return 5;
  if (type === "obliczeniowe") return 6;
  return 0;
}

export function buildSheet(exam: Exam): SheetModel {
  const kept = keptItems(exam);
  const tasks: SheetTask[] = kept.map((p, i) => ({
    no: i + 1,
    type: p.draft.type,
    content: p.draft.content.trim(),
    options: p.draft.type === "zamkniete" ? p.draft.options?.filter((o) => o.trim()) : undefined,
    points: p.draft.points,
  }));
  return {
    title: exam.title.trim() || "Klasówka",
    subtitle: [exam.subject, exam.level].map((s) => s.trim()).filter(Boolean).join(" · "),
    instructions: exam.instructions.trim(),
    durationMin: exam.durationMin,
    totalPoints: tasks.reduce((sum, t) => sum + t.points, 0),
    tasks,
    key: kept.map((p, i) => ({
      no: i + 1,
      content: p.draft.content.trim(),
      answer: p.draft.answer.trim(),
      points: p.draft.points,
    })),
  };
}

/** Linia z informacjami pod tytułem, np. "Biologia · 7 klasa · Czas: 45 min · Razem: 12 pkt". */
export function metaLine(m: SheetModel): string {
  return [m.subtitle, m.durationMin ? `Czas: ${m.durationMin} min` : "", `Razem: ${m.totalPoints} pkt`]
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
  return `${fileBaseName(m.title)}${variant === "klucz" ? "-klucz" : ""}.${ext}`;
}

/** Krótki fragment treści zadania do klucza odpowiedzi. */
export function excerpt(text: string, max = 90): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? oneLine.slice(0, max - 1).trimEnd() + "…" : oneLine;
}
