"use client";

import { DEFAULT_GRADE_SCALE, reviveScale } from "./exams/grades";
import type { TeacherProfile } from "./types";
import { createLocalStore, useLocalStore } from "./store";

export const DEFAULT_PROFILE: TeacherProfile = {
  name: "",
  subject: "",
  level: "",
  style: "przystepny",
  taskTypes: ["zamkniete", "otwarte"],
  notes: "",
  gradeScale: DEFAULT_GRADE_SCALE,
};

/** Profil z zapisanych danych: brakujące pola (np. skala ocen w starszych zapisach) dostają wartości domyślne. */
export function reviveProfile(raw: unknown): TeacherProfile {
  const saved = (raw && typeof raw === "object" ? raw : {}) as Partial<TeacherProfile>;
  return { ...DEFAULT_PROFILE, ...saved, gradeScale: reviveScale(saved.gradeScale) };
}

const profileStore = createLocalStore<TeacherProfile>("np.profile", DEFAULT_PROFILE, reviveProfile);

export function useProfile() {
  return useLocalStore(profileStore);
}
