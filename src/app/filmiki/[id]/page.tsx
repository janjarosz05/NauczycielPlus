import { Suspense } from "react";
import { VideoEditor } from "./VideoEditor";

export default function VideoPage() {
  // Identyfikator filmiku jest znany dopiero przy żądaniu, więc edytor ładuje się w Suspense.
  return (
    <Suspense fallback={<p className="mx-auto max-w-4xl text-muted">Wczytywanie filmiku…</p>}>
      <VideoEditor />
    </Suspense>
  );
}
