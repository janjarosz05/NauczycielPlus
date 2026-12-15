"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createExam } from "@/lib/exams/store";
import { createPresentation } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { createVideo } from "@/lib/videos/store";
import { useVideosShown } from "@/lib/videos/visible";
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
        <Link href="/" className="flex min-w-0 items-center gap-1 rounded-lg px-1 py-1 sm:px-2" aria-label="PoGodzinach, strona startowa">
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

/**
 * Znak: zegar narysowany długopisem, wskazówki na 16:00, czyli praca „po godzinach”,
 * i nazwa swobodną odmianą kroju (jak markerem) („Po” lżej, „Godzinach” grubo, bez dodatkowego koloru).
 */
function Wordmark() {
  return (
    <span className="flex items-center gap-2" aria-hidden>
      <svg viewBox="0 0 28 28" className="pen-stroke h-7 w-7 text-pen" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M14 3.2c6.2-.1 10.9 4.8 10.8 10.9-.1 6-4.9 10.7-10.9 10.6C7.9 24.6 3.2 19.8 3.3 13.8 3.4 8 8 3.3 14 3.2" style={{ ["--len" as string]: 70 }} />
        <path d="M14 14.2V7.6M14 14.2l5.4 3.1" style={{ ["--len" as string]: 14 }} />
      </svg>
      <span className="font-display text-[1.25rem] leading-none tracking-tight sm:text-[1.4rem]">
        <span className="font-medium">Po</span>
        <span className="font-bold">Godzinach</span>
      </span>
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

  const videosShown = useVideosShown();
  const items = CREATE.filter((c) => c.kind !== "video" || videosShown);

  const create = (kind: (typeof CREATE)[number]["kind"]) => {
    setOpen(false);
    if (kind === "exam") router.push(`/klasowki/${createExam(profile).id}`);
    if (kind === "presentation") router.push(`/prezentacje/${createPresentation(profile).id}`);
    if (kind === "video") router.push(`/filmiki/${createVideo(profile).id}`);
  };

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        className="btn h-10 max-sm:w-10 max-sm:px-0"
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
          <p className="px-3 pt-1 pb-2 text-sm font-semibold text-muted">Utwórz nowy materiał</p>
          <ul>
            {items.map(({ kind, label, hint, Icon }) => (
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
  { value: "light", label: "Jasny", hint: "Czysta biel, najlepszy w dzień", Icon: IconSun },
  { value: "dark", label: "Ciemny: grafit", hint: "Ciemnoszary, mniej męczy oczy wieczorem", Icon: IconMoon },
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
    <div ref={box} className="relative shrink-0">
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
          <p className="px-3 pt-1 pb-2 text-sm font-semibold text-muted">Wygląd aplikacji</p>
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
                  {theme === t.value && <span className="mt-1 text-accent" aria-hidden>✓</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="px-3 pt-2 pb-1 text-xs text-muted">Dotyczy tylko aplikacji. Wygląd prezentacji i wydruku wybierasz w profilu.</p>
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
      className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-lg font-bold"
      style={{ background: "var(--foreground)", color: "var(--background)" }}
      aria-label={profile.name && hydrated ? `Twój profil: ${profile.name}` : "Twój profil"}
    >
      {letter || <span aria-hidden>?</span>}
    </Link>
  );
}
