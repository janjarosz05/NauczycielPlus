"use client";

import { createLocalStore, useLocalStore } from "../store";
import { useVideos } from "./store";

/**
 * Filmiki są na razie ukryte: to najbardziej techniczna część aplikacji (sceny animowane kodem),
 * a pierwsi nauczyciele potrzebują klasówek i prezentacji. Nauczyciel włącza je w profilu.
 * Kto ma już choć jeden filmik, widzi je zawsze, żeby żadna praca nie zniknęła z menu.
 * Strony /filmiki działają cały czas (link, kopia zapasowa, testy).
 */
const videosOnStore = createLocalStore<boolean>("np.ui.videos", false, (raw) => raw === true);

/** Ręczny przełącznik z profilu. */
export const useVideosSwitch = () => useLocalStore(videosOnStore);

/** Czy pokazywać filmiki w menu, na starcie i w filtrach. */
export function useVideosShown() {
  const [on] = useLocalStore(videosOnStore);
  const videos = useVideos();
  return on || videos.length > 0;
}
