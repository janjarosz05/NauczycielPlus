"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ASK_PARAM } from "@/components/bench/useAutoAsk";
import type { MaterialStart } from "@/lib/collection";
import { createExam } from "@/lib/exams/store";
import { KIND_LABELS, type MaterialKind } from "@/lib/materials";
import { createPresentation } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";
import type { TeacherProfile } from "@/lib/types";
import { createVideo } from "@/lib/videos/store";
import { useVideosShown } from "@/lib/videos/visible";
import { Blank, PickBlank, WrappingBlank } from "./Blank";

const KINDS: Record<
  MaterialKind,
  { word: string; hint: string; blank: string; proposes: string; create: (p: TeacherProfile, start?: MaterialStart) => { id: string } }
> = {
  exam: { word: "klasówkę", hint: "zadania, klucz i kartka do druku", blank: "Zacznij od pustej kartki", proposes: "zadania", create: createExam },
  presentation: { word: "prezentację", hint: "slajdy do PowerPointa", blank: "Zacznij od pustej prezentacji", proposes: "slajdy", create: createPresentation },
  video: { word: "filmik", hint: "krótka animacja do pobrania", blank: "Zacznij od pustego filmiku", proposes: "sceny", create: createVideo },
};

/** Jedno zdanie do uzupełnienia, które jest formularzem nowego materiału. */
export function NewMaterial() {
  const [profile] = useProfile();
  const videosShown = useVideosShown();
  const router = useRouter();
  const [kind, setKind] = useState<MaterialKind>("exam");
  const [topic, setTopic] = useState("");
  /** `null`: nauczyciel nie ruszał pola, więc stoi w nim poziom z profilu. */
  const [level, setLevel] = useState<string | null>(null);
  const ready = topic.trim() !== "";
  const options = (Object.keys(KINDS) as MaterialKind[])
    .filter((k) => k !== "video" || videosShown)
    .map((k) => ({ value: k, label: KINDS[k].word, hint: KINDS[k].hint }));

  function open(start: MaterialStart, ask: boolean) {
    const made = KINDS[kind].create(profile, start);
    // Czyste pole po powrocie, a drugi Enter nie utworzy drugiego materiału.
    setTopic("");
    router.push(`${KIND_LABELS[kind].href}/${made.id}${ask ? `?${ASK_PARAM}=1` : ""}`);
  }

  return (
    <form
      aria-label="Nowy materiał"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) open({ topic, level: level ?? profile.level }, true);
      }}
    >
      <div className="sentence">
        <div>
          Przygotuj <PickBlank label="Rodzaj materiału" value={kind} options={options} onChange={setKind} /> na temat{" "}
          <WrappingBlank label="Temat" value={topic} onChange={setTopic} placeholder="np. unia lubelska" />
        </div>
        <div>
          Dla kogo: <Blank label="Klasa" value={level ?? profile.level} onChange={setLevel} placeholder="np. 2 LO" />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="submit" className="btn-go min-h-14 px-8 text-lg" disabled={!ready} aria-describedby="start-hint">
          Zaczynamy <span aria-hidden>→</span>
        </button>
        <button type="button" className="btn-desk min-h-14" onClick={() => open({ level: level ?? profile.level }, false)}>
          {KINDS[kind].blank}
        </button>
        <p id="start-hint" className="text-muted">
          {ready ? `AI zaproponuje ${KINDS[kind].proposes}, Ty zdecydujesz.` : "Wpisz temat, a AI zaproponuje. Ty zdecydujesz."}
        </p>
      </div>
    </form>
  );
}
