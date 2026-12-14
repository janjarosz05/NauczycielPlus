"use client";

import { useSyncExternalStore } from "react";
import { useExams } from "@/lib/exams/store";
import { byRecent, examMaterial, presentationMaterial, videoMaterial, type Material, type MaterialKind } from "@/lib/materials";
import { usePresentations } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";
import { ownThemesToThemes, resolveTheme } from "@/lib/themes";
import { useVideos } from "@/lib/videos/store";

/** Materiały nauczyciela z tej przeglądarki, od ostatnio zmienianego. Z `kind`: tylko jeden rodzaj. */
export function useMaterials(kind?: MaterialKind): Material[] {
  const exams = useExams();
  const presentations = usePresentations();
  const videos = useVideos();
  const [profile] = useProfile();
  const own = ownThemesToThemes(profile.ownThemes);
  const theme = (mine: unknown) => resolveTheme(mine, profile.theme, own);

  const all: Material[] = [];
  if (!kind || kind === "exam") all.push(...exams.map(examMaterial));
  if (!kind || kind === "presentation") all.push(...presentations.map((p) => presentationMaterial(p, theme(p.theme))));
  if (!kind || kind === "video") all.push(...videos.map((v) => videoMaterial(v, theme(v.theme))));
  return all.sort(byRecent);
}

// Wspólny zegar dla napisów „5 minut temu”: tyka co pół minuty, na serwerze nie ma czasu (0).
let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function snapshot() {
  // Pierwszy odczyt w przeglądarce ustawia zegar; potem zmienia go tylko interwał, więc wartość jest stabilna między renderami.
  if (now === 0) now = Date.now();
  return now;
}

/** Bieżący czas do napisów względnych. 0 podczas renderowania na serwerze. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}
