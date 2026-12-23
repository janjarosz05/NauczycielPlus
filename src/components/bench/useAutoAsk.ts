"use client";

import { useEffect, useRef } from "react";

/** Parametr adresu, z którym strona startowa otwiera nowy materiał, gdy nauczyciel już powiedział, czego chce. */
export const ASK_PARAM = "zapytaj";

/**
 * Nauczyciel wpisał temat na stronie startowej i kliknął „Zaczynamy”, więc prośba do AI rusza od razu
 * po otwarciu materiału, dokładnie raz. Parametr znika z adresu, żeby odświeżenie strony nie pytało AI drugi raz.
 */
export function useAutoAsk(ask: () => void) {
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has(ASK_PARAM)) return;
    asked.current = true;
    url.searchParams.delete(ASK_PARAM);
    window.history.replaceState(null, "", url.pathname + url.search);
    ask();
  });
}
