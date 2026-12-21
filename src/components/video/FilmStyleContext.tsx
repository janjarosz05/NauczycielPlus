"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_STYLE, type FilmStyle } from "@/lib/animation/styles";

const FilmStyleContext = createContext<FilmStyle>(DEFAULT_STYLE);

/** Styl filmiku, który właśnie edytujemy. Biorą go stąd wszystkie odtwarzacze scen i zapis do MP4. */
export function FilmStyleProvider({ style, children }: { style: FilmStyle; children: ReactNode }) {
  return <FilmStyleContext.Provider value={style}>{children}</FilmStyleContext.Provider>;
}

export const useFilmStyle = () => useContext(FilmStyleContext);
