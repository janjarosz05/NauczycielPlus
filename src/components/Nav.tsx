import Link from "next/link";
import { Suspense } from "react";
import { ActiveMenu, Menu } from "./shell/Menu";
import { LookMenu } from "./shell/LookMenu";

/** Górny pasek strony: znak, menu (na telefonie na dole ekranu) i wygląd aplikacji. */
export function Nav() {
  return (
    <header className="top">
      <Link href="/" className="-ml-1 flex items-center rounded-lg px-1 py-1" aria-label="PoGodzinach, strona startowa">
        <Wordmark />
      </Link>
      <div className="flex-1" />
      {/* Adres strony jest znany dopiero przy żądaniu, więc wyróżnienie aktywnego linku czeka w Suspense. */}
      <Suspense fallback={<Menu />}>
        <ActiveMenu />
      </Suspense>
      <LookMenu />
    </header>
  );
}

/** Zegar ze wskazówkami na 16:00, czyli praca „po godzinach”, i nazwa pisana markerem. */
function Wordmark() {
  return (
    <span className="flex items-center gap-2.5" aria-hidden>
      <svg viewBox="0 0 28 28" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <circle cx="14" cy="14" r="11" />
        <path d="M14 14.2V7.6M14 14.2l5.4 3.1" />
      </svg>
      <span className="font-display text-[1.45rem] leading-none tracking-tight">
        <span className="font-medium">Po</span>
        <span className="font-extrabold">Godzinach</span>
      </span>
    </span>
  );
}
