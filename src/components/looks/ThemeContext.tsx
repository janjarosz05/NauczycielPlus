"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_THEME, type Theme } from "@/lib/themes";

const ThemeContext = createContext<Theme>(DEFAULT_THEME);

/** Motyw materiału, który właśnie edytujemy. Podglądy slajdów i odtwarzacze scen biorą go stąd. */
export function ThemeProvider({ theme, children }: { theme: Theme; children: ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
