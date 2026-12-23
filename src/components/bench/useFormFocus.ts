"use client";

import { useEffect, useRef } from "react";
import { firstField, focusOn } from "./focus";

/**
 * Formularz, który otwiera się w miejscu przycisku („✎ Popraw”, „+ Dodaj własne zadanie”): fokus idzie na pierwsze pole,
 * a po zapisaniu i anulowaniu wraca na przycisk, który formularz otworzył.
 */
export function useFormFocus<T extends HTMLElement = HTMLDivElement>(open: boolean) {
  const form = useRef<T>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const was = useRef(false);
  useEffect(() => {
    if (open === was.current) return;
    was.current = open;
    if (open) focusOn(firstField(form.current));
    else if (document.activeElement === document.body) focusOn(opener.current);
  }, [open]);
  return { form, opener };
}
