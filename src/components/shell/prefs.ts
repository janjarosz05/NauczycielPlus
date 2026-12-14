"use client";

import { createLocalStore, useLocalStore } from "@/lib/store";
import { UI_GUIDE_KEY, UI_THEME_KEY, type UiGuide, type UiTheme } from "./uiPrefs";

const themeStore = createLocalStore<UiTheme>(UI_THEME_KEY, "system", (raw) =>
  raw === "light" || raw === "dark" ? raw : "system",
);
const guideStore = createLocalStore<UiGuide>(UI_GUIDE_KEY, "auto", (raw) => (raw === "full" || raw === "mini" ? raw : "auto"));

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Przełącza motyw aplikacji od razu (atrybut na <html>) i zapamiętuje wybór. */
export function setUiTheme(t: UiTheme) {
  themeStore.set(t);
  applyUiTheme(t);
}

export function applyUiTheme(t: UiTheme) {
  document.documentElement.dataset.uiTheme = t === "system" ? (systemDark() ? "dark" : "light") : t;
}

export const useUiTheme = () => useLocalStore(themeStore)[0];

/** ☰: szeroki przewodnik z podpisami albo wąski z samymi ikonami. */
export function toggleGuide() {
  const d = document.documentElement;
  const current = d.dataset.guide ?? (window.matchMedia("(min-width: 1280px)").matches ? "full" : "mini");
  const next = current === "full" ? "mini" : "full";
  d.dataset.guide = next;
  guideStore.set(next);
}
