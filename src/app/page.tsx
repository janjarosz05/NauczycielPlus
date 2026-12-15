"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KIND_ICON, MaterialGrid } from "@/components/materials/MaterialGrid";
import { useMaterials } from "@/components/materials/useMaterials";
import { BackupReminder } from "@/components/BackupReminder";
import { useWelcomed, Welcome } from "@/components/Welcome";
import { useAiState } from "@/lib/ai/status";
import { createExam } from "@/lib/exams/store";
import { KIND_LABELS, type MaterialKind } from "@/lib/materials";
import { plural } from "@/lib/pl";
import { createPresentation } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { createVideo } from "@/lib/videos/store";
import { useVideosShown } from "@/lib/videos/visible";

type Filter = "all" | MaterialKind;

export default function Home() {
  const [profile] = useProfile();
  const ai = useAiState();
  const hydrated = useHydrated();
  const configured = Boolean(profile.subject);
  const [welcomed] = useWelcomed();
  const all = useMaterials();
  const [filter, setFilter] = useState<Filter>("all");
  const waiting = all.filter((m) => m.pending > 0);
  const waitingCount = waiting.reduce((n, m) => n + m.pending, 0);
  const shown = filter === "all" ? all : all.filter((m) => m.kind === filter);
  const count = (k: MaterialKind) => all.filter((m) => m.kind === k).length;
  const videosShown = useVideosShown();
  const kinds = (Object.keys(KIND_LABELS) as MaterialKind[]).filter((k) => k !== "video" || videosShown);

  return (
    <div className="mx-auto max-w-[96rem] space-y-10">
      <div className="stagger space-y-10">
        <section className="max-w-3xl">
          <p className="text-lg font-semibold text-muted">
            {profile.name ? `Dzień dobry, ${profile.name}` : "Witaj w PoGodzinach"}
          </p>
          <h1 className="mt-1 text-[clamp(1.9rem,3.4vw,2.7rem)] leading-[1.1]">
            AI proponuje.{" "}
            <span className="relative inline-block text-pen">
              Ty decydujesz.
              <svg
                className="pen-stroke absolute -bottom-1.5 left-0 h-2.5 w-full"
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M3 8c40-5 90-7 150-4 15 1 30 2 44 4" style={{ ["--len" as string]: 210 }} />
              </svg>
            </span>
          </h1>
          <p className="mt-3 max-w-[62ch] text-muted">
            {videosShown ? "Każde zadanie, slajd i scena" : "Każde zadanie i każdy slajd"} przechodzi przez Twoje ręce:
            akceptujesz, poprawiasz albo odrzucasz.
          </p>
        </section>

        {hydrated && !configured && !welcomed && <Welcome />}

        <section aria-labelledby="create-heading" className="space-y-4">
          <h2 id="create-heading" className="text-2xl font-bold">
            Co dziś przygotowujesz?
          </h2>
          <StartCards />
        </section>

        {hydrated && <BackupReminder materials={all.length} />}

        {waiting.length > 0 && (
          <section aria-labelledby="waiting-heading" className="space-y-4">
            <div className="flex items-baseline gap-3">
              <h2 id="waiting-heading" className="text-2xl font-bold">
                Czeka na Twoją decyzję
              </h2>
              <span className="tally text-sm">{waitingCount}</span>
            </div>
            <p className="-mt-2 text-muted">
              {waitingCount} {plural(waitingCount, "propozycja AI czeka", "propozycje AI czekają", "propozycji AI czeka")} na Twoje
              „tak”, poprawkę albo „nie”. Czerwony pasek pod miniaturą pokazuje, ile decyzji już za Tobą.
            </p>
            <MaterialGrid items={waiting.slice(0, 4)} />
          </section>
        )}

        <section aria-labelledby="mine-heading" className="space-y-5">
          <h2 id="mine-heading" className="text-2xl font-bold">
            Twoje materiały
          </h2>
          {hydrated && all.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pokaż">
              <button type="button" className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
                Wszystko <span className="font-normal opacity-70">{all.length}</span>
              </button>
              {kinds.map((k) => (
                <button key={k} type="button" className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {KIND_LABELS[k].many} <span className="font-normal opacity-70">{count(k)}</span>
                </button>
              ))}
            </div>
          )}
          {hydrated && shown.length > 0 && <MaterialGrid items={shown} />}
          {hydrated && shown.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-5 text-muted">
              {filter === "all"
                ? `Tu pojawią się Twoje klasówki${videosShown ? ", prezentacje i filmiki" : " i prezentacje"}. Zacznij od jednego z kafelków wyżej.`
                : `Nie masz jeszcze ${KIND_LABELS[filter].none}.`}
            </p>
          )}
        </section>
      </div>

      <p className="text-xs text-muted" data-testid="engine">
        Silnik:{" "}
        {ai.mode === "real"
          ? `prawdziwe AI (OpenAI, model ${ai.status?.model})`
          : ai.mode === "checking"
            ? "sprawdzam…"
            : ai.mode === "needs-code"
              ? "prawdziwe AI czeka na kod dostępu"
              : ai.mode === "offline"
                ? "brak połączenia ze stroną"
                : "udawane AI (tryb próbny)"}
      </p>
    </div>
  );
}

const START: { kind: MaterialKind; title: string; text: string }[] = [
  { kind: "exam", title: "Nowa klasówka", text: "AI proponuje zadania, Ty wybierasz. Eksport do PDF i Worda." },
  { kind: "presentation", title: "Nowa prezentacja", text: "Najpierw konspekt, potem slajdy. Eksport do PowerPointa." },
  { kind: "video", title: "Nowy filmik", text: "Scenariusz, potem sceny animowane kodem. Zapis do MP4." },
];

/** Duże kafelki „co dziś przygotowujesz?”: każdy od razu tworzy materiał i otwiera go. Filmik tylko, gdy jest włączony. */
function StartCards() {
  const [profile] = useProfile();
  const videosShown = useVideosShown();
  const cards = START.filter((s) => s.kind !== "video" || videosShown);
  const router = useRouter();
  const create = (kind: MaterialKind) => {
    if (kind === "exam") router.push(`/klasowki/${createExam(profile).id}`);
    if (kind === "presentation") router.push(`/prezentacje/${createPresentation(profile).id}`);
    if (kind === "video") router.push(`/filmiki/${createVideo(profile).id}`);
  };
  return (
    <div className={`grid gap-4 ${cards.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`} data-testid="start-cards">
      {cards.map((s) => {
        const Icon = KIND_ICON[s.kind];
        return (
          <button
            key={s.kind}
            type="button"
            onClick={() => create(s.kind)}
            className="group flex items-start gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-[var(--shadow)] transition hover:-translate-y-0.5 hover:border-accent hover:shadow-[var(--shadow-lift)]"
          >
            <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-accent-soft text-accent">
              <Icon className="h-6 w-6" />
            </span>
            <span>
              <span className="block font-display text-lg font-bold group-hover:text-accent">{s.title}</span>
              <span className="mt-0.5 block text-sm text-muted">{s.text}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
