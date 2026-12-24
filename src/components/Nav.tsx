import Link from "next/link";
import { Suspense } from "react";
import { ActiveMenu, Menu } from "./shell/Menu";
import { Logo } from "./shell/Logo";
import { LookMenu } from "./shell/LookMenu";

/** Górny pasek strony: znak, menu (na telefonie na dole ekranu) i wygląd aplikacji. */
export function Nav() {
  return (
    <header className="top">
      <Link href="/" className="-ml-1 flex items-center rounded-lg px-1 py-1" aria-label="PoGodzinach, strona startowa">
        <Logo />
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
