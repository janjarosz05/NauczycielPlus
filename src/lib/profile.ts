"use client";

import { DEFAULT_GRADE_SCALE, reviveScale } from "./exams/grades";
import { DEFAULT_SHEET_STYLE_ID, isSheetStyleId } from "./export/sheetStyle";
import { DEFAULT_THEME_ID, isThemeId, ownThemesToThemes, reviveOwnThemes, type OwnTheme, type Theme } from "./themes";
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
  ownThemes: [],
  sheetStyle: DEFAULT_SHEET_STYLE_ID,
};

/**
 * Profil z zapisanych danych: brakujące pola (np. skala ocen albo wygląd w starszych zapisach)
 * dostają wartości domyślne, tak samo jak nazwa motywu albo stylu, której już nie ma.
 */
export function reviveProfile(raw: unknown): TeacherProfile {
  const saved = (raw && typeof raw === "object" ? raw : {}) as Partial<TeacherProfile>;
  const ownThemes = reviveOwnThemes(saved.ownThemes);
  const knownTheme = isThemeId(saved.theme) || ownThemes.some((o) => o.id === saved.theme);
  return {
    ...DEFAULT_PROFILE,
    ...saved,
    gradeScale: reviveScale(saved.gradeScale),
    theme: knownTheme ? (saved.theme as string) : DEFAULT_THEME_ID,
    ownThemes,
    sheetStyle: isSheetStyleId(saved.sheetStyle) ? saved.sheetStyle : DEFAULT_SHEET_STYLE_ID,
  };
}

const ownCache = new WeakMap<readonly OwnTheme[], Theme[]>();

/**
 * Własne motywy nauczyciela w postaci gotowej do użycia (podglądy, eksport).
 * Ta sama lista z profilu daje te same obiekty, więc podglądy nie przerysowują się bez potrzeby.
 */
export function profileOwnThemes(p: TeacherProfile): Theme[] {
  let themes = ownCache.get(p.ownThemes);
  if (!themes) {
    themes = ownThemesToThemes(p.ownThemes);
    ownCache.set(p.ownThemes, themes);
  }
  return themes;
}

const profileStore = createLocalStore<TeacherProfile>("np.profile", DEFAULT_PROFILE, reviveProfile);

export function useProfile() {
  return useLocalStore(profileStore);
}
