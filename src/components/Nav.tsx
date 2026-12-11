import { Suspense } from "react";
import { ActiveNavLinks } from "./nav/ActiveNavLinks";
import { NavLinkList } from "./nav/NavLinkList";

export function Nav() {
  return (
    <header className="border-b border-border bg-card">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3 text-sm">
        <span className="font-semibold">Nauczyciel Plus</span>
        {/* Adres strony jest znany dopiero przy żądaniu, więc wyróżnienie aktywnego linku czeka w Suspense. */}
        <Suspense fallback={<NavLinkList />}>
          <ActiveNavLinks />
        </Suspense>
      </nav>
    </header>
  );
}
