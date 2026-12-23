"use client";

import { createCollection, newId, type MaterialStart } from "../collection";
import type { Exam, TeacherProfile } from "../types";

export { newId };

const exams = createCollection<Exam>("np.exams", (raw) => ({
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
}));

export const useExams = () => exams.useAll();
export const useExam = (id: string) => exams.useOne(id);
export const updateExam = exams.update;
export const deleteExam = exams.remove;
export const copyExam = exams.copy;

/** `start`: to, co nauczyciel wpisał już na stronie startowej. Puste pola biorą wartości z profilu. */
export function createExam(profile: TeacherProfile, start: MaterialStart = {}): Exam {
  const now = Date.now();
  return exams.add({
    id: newId(),
    title: "Nowa klasówka",
    subject: profile.subject,
    level: start.level?.trim() || profile.level,
    topic: start.topic?.trim() ?? "",
    instructions: "",
    durationMin: null,
    createdAt: now,
    updatedAt: now,
    items: [],
  });
}
