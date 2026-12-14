import { Suspense } from "react";
import { ActiveGuide } from "./shell/ActiveGuide";
import { Guide } from "./shell/Guide";
import { TopBar } from "./shell/TopBar";

/** Górny pasek i przewodnik po aplikacji (z lewej, a na telefonie na dole). */
export function Nav() {
  return (
    <>
      <TopBar />
      {/* Adres strony jest znany dopiero przy żądaniu, więc wyróżnienie aktywnego linku czeka w Suspense. */}
      <Suspense fallback={<Guide />}>
        <ActiveGuide />
      </Suspense>
    </>
  );
}
