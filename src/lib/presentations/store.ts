"use client";

import { createCollection, newId, type MaterialStart } from "../collection";
import type { Presentation, TeacherProfile } from "../types";

const presentations = createCollection<Presentation>("np.presentations", (raw) => ({
  title: "Nowa prezentacja",
  subject: "",
  level: "",
  topic: "",
  context: "",
  stage: "outline",
  createdAt: 0,
  updatedAt: 0,
  ...raw,
  outline: Array.isArray(raw.outline) ? raw.outline : [],
  slides: Array.isArray(raw.slides) ? raw.slides : [],
}));

export const usePresentations = () => presentations.useAll();
export const usePresentation = (id: string) => presentations.useOne(id);
export const updatePresentation = presentations.update;
export const deletePresentation = presentations.remove;
export const copyPresentation = presentations.copy;

/** `start`: to, co nauczyciel wpisał już na stronie startowej. Puste pola biorą wartości z profilu. */
export function createPresentation(profile: TeacherProfile, start: MaterialStart = {}): Presentation {
  const now = Date.now();
  return presentations.add({
    id: newId(),
    title: "Nowa prezentacja",
    subject: profile.subject,
    level: start.level?.trim() || profile.level,
    topic: start.topic?.trim() ?? "",
    context: "",
    stage: "outline",
    outline: [],
    slides: [],
    createdAt: now,
    updatedAt: now,
  });
}
