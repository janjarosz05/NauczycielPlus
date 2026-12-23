"use client";

import { useSyncExternalStore } from "react";

/** Ten sam próg co w warsztacie (bench.css): od tej szerokości panel i blat widać obok siebie. */
const QUERY = "(min-width: 1024px)";

function subscribe(change: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

/**
 * Czy blat jest widoczny obok panelu. Od tego zależy, gdzie stoi odtwarzacz sceny: ma być dokładnie jeden,
 * więc nie wystarczy ukryć drugiego w CSS (grałby dalej i mylił czytnik ekranu).
 */
export const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => true,
  );
