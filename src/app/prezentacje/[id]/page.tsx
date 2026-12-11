import { Suspense } from "react";
import { PresentationEditor } from "./PresentationEditor";

export default function PresentationPage() {
  // Identyfikator prezentacji jest znany dopiero przy żądaniu, więc edytor ładuje się w Suspense.
  return (
    <Suspense fallback={<p className="mx-auto max-w-4xl text-muted">Wczytywanie prezentacji…</p>}>
      <PresentationEditor />
    </Suspense>
  );
}
