"use client";

import { createCollection, newId } from "../collection";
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

export function createExam(profile: TeacherProfile): Exam {
  const now = Date.now();
  return exams.add({
    id: newId(),
    title: "Nowa klasówka",
    subject: profile.subject,
    level: profile.level,
    topic: "",
    instructions: "",
    durationMin: null,
    createdAt: now,
    updatedAt: now,
    items: [],
  });
}
