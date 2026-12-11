import { Suspense } from "react";
import { ExamEditor } from "./ExamEditor";

export default function ExamPage() {
  // Identyfikator klasówki jest znany dopiero przy żądaniu, więc edytor ładuje się w Suspense.
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl text-muted">Wczytywanie klasówki…</p>}>
      <ExamEditor />
    </Suspense>
  );
}
