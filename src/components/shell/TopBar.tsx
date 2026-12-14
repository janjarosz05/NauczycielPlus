"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createExam } from "@/lib/exams/store";
import { createPresentation } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { createVideo } from "@/lib/videos/store";
import { IconDevice, IconExam, IconFilm, IconMenu, IconMoon, IconPlus, IconSlides, IconSun } from "./icons";
import { applyUiTheme, setUiTheme, toggleGuide, useUiTheme } from "./prefs";
import type { UiTheme } from "./uiPrefs";
import { useDismiss } from "./useDismiss";

/** Górny pasek: ☰, znak aplikacji, „Utwórz”, jasny/ciemny i profil. */
export function TopBar() {
  return (
    <header className="shell-top">
      <div className="flex h-full items-center gap-2 px-2 sm:px-4">
        <button
          type="button"
          className="hidden h-10 w-10 items-center justify-center rounded-full hover:bg-card-sunk md:flex"
          aria-label="Zwiń albo rozwiń menu boczne"
          onClick={toggleGuide}
        >
          <IconMenu className="h-6 w-6" />
        </button>
        <Link href="/" className="flex items-center gap-1 rounded-lg px-2 py-1" aria-label="Nauczyciel Plus, strona startowa">
          <Wordmark />
        </Link>
        <div className="flex-1" />
        <CreateMenu />
        <ThemeMenu />
        <Avatar />
      </div>
    </header>
  );
}

/** „Nauczyciel” krojem Brygada i plus postawiony czerwonym długopisem. */
function Wordmark() {
  return (
    <span className="flex items-center gap-0.5" aria-hidden>
      <span className="font-display text-[1.35rem] leading-none font-bold tracking-tight">Nauczyciel</span>
      <svg viewBox="0 0 24 24" className="pen-stroke -mt-2 h-6 w-6 text-pen" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M12.5 4.5c-.3 5-.2 10 .4 15" style={{ ["--len" as string]: 20 }} />
        <path d="M4.5 12.2c5-.6 10-.7 15-.2" style={{ ["--len" as string]: 20 }} />
      </svg>
    </span>
  );
}

const CREATE = [
  { kind: "exam", label: "Klasówka", hint: "AI proponuje zadania, Ty wybierasz", Icon: IconExam },
  { kind: "presentation", label: "Prezentacja", hint: "Najpierw konspekt, potem slajdy", Icon: IconSlides },
  { kind: "video", label: "Filmik", hint: "Scenariusz, potem animowane sceny", Icon: IconFilm },
] as const;

function CreateMenu() {
  const [open, setOpen] = useState(false);
  const [profile] = useProfile();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useDismiss(box, open, close);

  const create = (kind: (typeof CREATE)[number]["kind"]) => {
    setOpen(false);
    if (kind === "exam") router.push(`/klasowki/${createExam(profile).id}`);
    if (kind === "presentation") router.push(`/prezentacje/${createPresentation(profile).id}`);
    if (kind === "video") router.push(`/filmiki/${createVideo(profile).id}`);
  };

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        className="btn h-10"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <IconPlus className="h-5 w-5" />
        <span className="hidden sm:inline">Utwórz</span>
        <span className="sr-only sm:hidden">Utwórz</span>
      </button>
      {open && (
        <div className="absolute top-12 right-0 z-50 w-72 rounded-2xl border border-border bg-card p-2 shadow-[var(--shadow-lift)]">
          <p className="px-3 pt-1 pb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">Utwórz nową</p>
          <ul>
            {CREATE.map(({ kind, label, hint, Icon }) => (
              <li key={kind}>
                <button
                  type="button"
                  className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-card-sunk"
                  onClick={() => create(kind)}
                >
                  <Icon className="mt-0.5 h-6 w-6 shrink-0" />
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-sm text-muted">{hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const THEMES: { value: UiTheme; label: string; hint: string; Icon: (p: { className?: string }) => React.ReactNode }[] = [
  { value: "system", label: "Jak w urządzeniu", hint: "Jasny w dzień, ciemny wieczorem, jeśli tak masz ustawione", Icon: IconDevice },
  { value: "light", label: "Jasny: zeszyt", hint: "Kremowy papier w kratkę", Icon: IconSun },
  { value: "dark", label: "Ciemny: tablica", hint: "Zielona tablica i kreda, mniej męczy oczy wieczorem", Icon: IconMoon },
];

function ThemeMenu() {
  const theme = useUiTheme();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useDismiss(box, open, close);

  // „Jak w urządzeniu”: gdy system przełączy się wieczorem na ciemny, aplikacja idzie za nim.
  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyUiTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const current = THEMES.find((t) => t.value === theme) ?? THEMES[0];
  const Icon = hydrated ? current.Icon : IconDevice;

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-card-sunk"
        aria-label={`Wygląd aplikacji: ${hydrated ? current.label : "Jak w urządzeniu"}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon className="h-6 w-6" />
      </button>
      {open && (
        <div className="absolute top-12 right-0 z-50 w-80 rounded-2xl border border-border bg-card p-2 shadow-[var(--shadow-lift)]">
          <p className="px-3 pt-1 pb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">Wygląd aplikacji</p>
          <ul role="radiogroup" aria-label="Wygląd aplikacji">
            {THEMES.map((t) => (
              <li key={t.value}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={theme === t.value}
                  className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-card-sunk aria-checked:bg-card-sunk"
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
                  {theme === t.value && <span className="mt-1 text-pen" aria-hidden>✓</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="px-3 pt-2 pb-1 text-xs text-muted">Dotyczy tylko aplikacji. Wygląd prezentacji, filmików i wydruku wybierasz w profilu.</p>
        </div>
      )}
    </div>
  );
}

/** Inicjał z profilu (bez „Pani”/„Pan”), jak zdjęcie konta. */
function initialOf(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => !/^(pani|pan|p\.)$/i.test(w));
  return (words[0]?.[0] ?? "").toUpperCase();
}

function Avatar() {
  const [profile] = useProfile();
  const hydrated = useHydrated();
  const letter = hydrated ? initialOf(profile.name) : "";
  return (
    <Link
      href="/profil"
      className="ml-1 flex h-9 w-9 items-center justify-center rounded-full font-display text-lg font-bold"
      style={{ background: "var(--pen)", color: "var(--background)" }}
      aria-label={profile.name && hydrated ? `Twój profil: ${profile.name}` : "Twój profil"}
    >
      {letter || <span aria-hidden>?</span>}
    </Link>
  );
}
