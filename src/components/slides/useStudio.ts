"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

/**
 * Otwarty slajd jest w adresie (?slajd=…), więc „Wstecz” w przeglądarce zamyka edytor, a nie całą prezentację,
 * i odświeżenie strony wraca w to samo miejsce.
 */
export function useStudio() {
  const id = useSearchParams().get("slajd");
  const [part, setPart] = useState<string | null>(null);
  /** Edytor otwarty przyciskiem ma swój wpis w historii. Otwarty prosto z adresu go nie ma. */
  const pushed = useRef(false);
  const url = (slide: string) => `?slajd=${encodeURIComponent(slide)}`;
  return {
    id,
    part,
    open(slide: string, at?: string) {
      setPart(at ?? null);
      pushed.current = true;
      window.history.pushState(null, "", url(slide));
    },
    go(slide: string) {
      setPart(null);
      window.history.replaceState(null, "", url(slide));
    },
    close() {
      if (pushed.current) window.history.back();
      else window.history.replaceState(null, "", window.location.pathname);
      pushed.current = false;
    },
  };
}
