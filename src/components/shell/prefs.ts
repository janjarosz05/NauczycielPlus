"use client";

import { createLocalStore, useLocalStore } from "@/lib/store";
import { DEFAULT_UI_THEME, UI_THEME_KEY, type UiTheme } from "./uiPrefs";

const themeStore = createLocalStore<UiTheme>(UI_THEME_KEY, DEFAULT_UI_THEME, (raw) =>
  raw === "light" || raw === "dark" ? raw : DEFAULT_UI_THEME,
);

/** Przełącza wygląd aplikacji od razu (atrybut na <html>) i zapamiętuje wybór. */
export function setUiTheme(t: UiTheme) {
  themeStore.set(t);
  document.documentElement.dataset.uiTheme = t;
}

export const useUiTheme = () => useLocalStore(themeStore)[0];
