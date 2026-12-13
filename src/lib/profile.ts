"use client";

import { DEFAULT_GRADE_SCALE, reviveScale } from "./exams/grades";
import { DEFAULT_SHEET_STYLE_ID, isSheetStyleId } from "./export/sheetStyle";
import { DEFAULT_THEME_ID, isThemeId } from "./themes";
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
  theme: DEFAULT_THEME_ID,
  sheetStyle: DEFAULT_SHEET_STYLE_ID,
};

/**
 * Profil z zapisanych danych: brakujące pola (np. skala ocen albo wygląd w starszych zapisach)
 * dostają wartości domyślne, tak samo jak nazwa motywu albo stylu, której już nie ma.
 */
export function reviveProfile(raw: unknown): TeacherProfile {
  const saved = (raw && typeof raw === "object" ? raw : {}) as Partial<TeacherProfile>;
  return {
    ...DEFAULT_PROFILE,
    ...saved,
    gradeScale: reviveScale(saved.gradeScale),
    theme: isThemeId(saved.theme) ? saved.theme : DEFAULT_THEME_ID,
    sheetStyle: isSheetStyleId(saved.sheetStyle) ? saved.sheetStyle : DEFAULT_SHEET_STYLE_ID,
  };
}

const profileStore = createLocalStore<TeacherProfile>("np.profile", DEFAULT_PROFILE, reviveProfile);

export function useProfile() {
  return useLocalStore(profileStore);
}
