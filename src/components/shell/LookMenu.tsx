"use client";

import { useCallback, useRef, useState } from "react";
import { useHydrated } from "@/lib/store";
import { IconLamp, IconMoon, IconSun } from "./icons";
import { setUiTheme, useUiTheme } from "./prefs";
import type { UiTheme } from "./uiPrefs";
import { useDismiss } from "./useDismiss";

const LOOKS: { value: UiTheme; label: string; hint: string; Icon: (p: { className?: string }) => React.ReactNode }[] = [
  { value: "desk", label: "Ciemne biurko", hint: "Białe kartki na ciemnym blacie", Icon: IconLamp },
  { value: "light", label: "Jasne biurko", hint: "Do jasnego pokoju i na rzutnik", Icon: IconSun },
  { value: "dark", label: "Noc", hint: "Ciemne są też panele, najmniej świeci", Icon: IconMoon },
];

/** Wygląd samej aplikacji na tym urządzeniu. */
export function LookMenu() {
  const look = useUiTheme();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useDismiss(box, open, close);

  const current = LOOKS.find((t) => hydrated && t.value === look) ?? LOOKS[0];

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        className="btn-desk btn-icon"
        aria-label={`Wygląd aplikacji: ${current.label}`}
        data-tip="Wygląd aplikacji"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <current.Icon className="h-6 w-6" />
      </button>
      {open && (
        <div className="menu absolute top-13 right-0 z-50 w-[min(20rem,calc(100vw-2rem))]">
          <p className="px-3 pt-1 pb-2 font-bold">Wygląd aplikacji</p>
          <ul aria-label="Wygląd aplikacji">
            {LOOKS.map((t) => (
              <li key={t.value}>
                <button
                  type="button"
                  aria-pressed={look === t.value}
                  className="menu-row"
                  onClick={() => {
                    setUiTheme(t.value);
                    close(true);
                  }}
                >
                  <t.Icon className="mt-0.5 h-6 w-6 shrink-0" />
                  <span className="flex-1">
                    <span className="block font-semibold">{t.label}</span>
                    <span className="block text-sm text-muted">{t.hint}</span>
                  </span>
                  {look === t.value && (
                    <span className="mt-1 font-bold text-accent" aria-hidden>
                      ✓
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <p className="px-3 pt-2 pb-1 text-sm text-muted">Wygląd slajdów i wydruku wybierasz osobno, przy materiale.</p>
        </div>
      )}
    </div>
  );
}
