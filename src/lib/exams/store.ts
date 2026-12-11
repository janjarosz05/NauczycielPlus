"use client";

import type { Exam, TeacherProfile } from "../types";
import { createLocalStore, useLocalStore } from "../store";

type ExamMap = Record<string, Exam>;

/** Uzupełnia brakujące pola, żeby starsze zapisy nie psuły aplikacji. */
function normalizeExam(raw: Partial<Exam> & { id: string }): Exam {
  return {
    title: "Nowa klasówka",
    subject: "",
    level: "",
    topic: "",
    instructions: "",
    durationMin: null,
    createdAt: 0,
    updatedAt: 0,
    ...raw,
    items: Array.isArray(raw.items) ? raw.items : [],
  };
}

const EMPTY: ExamMap = {};

const examStore = createLocalStore<ExamMap>("np.exams", EMPTY, (raw) => {
  if (!raw || typeof raw !== "object") return EMPTY;
  const out: ExamMap = {};
  for (const [id, exam] of Object.entries(raw as Record<string, Partial<Exam>>)) {
    if (exam && typeof exam === "object") out[id] = normalizeExam({ ...exam, id });
  }
  return out;
});

/** Losowy identyfikator. Wywoływany tylko w reakcji na kliknięcie, nigdy w trakcie renderowania. */
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Wszystkie klasówki, od ostatnio zmienianej. */
export function useExams(): Exam[] {
  const [all] = useLocalStore(examStore);
  return Object.values(all).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function useExam(id: string): Exam | undefined {
  const [all] = useLocalStore(examStore);
  return all[id];
}

export function createExam(profile: TeacherProfile): Exam {
  const now = Date.now();
  const exam: Exam = normalizeExam({
    id: newId(),
    subject: profile.subject,
    level: profile.level,
    createdAt: now,
    updatedAt: now,
  });
  examStore.update((all) => ({ ...all, [exam.id]: exam }));
  return exam;
}

/** Zmienia klasówkę na podstawie jej najświeższej wersji. */
export function updateExam(id: string, fn: (e: Exam) => Exam) {
  examStore.update((all) => {
    const exam = all[id];
    if (!exam) return all;
    return { ...all, [id]: { ...fn(exam), updatedAt: Date.now() } };
  });
}

export function deleteExam(id: string) {
  examStore.update((all) => {
    const rest = { ...all };
    delete rest[id];
    return rest;
  });
}
