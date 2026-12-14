"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { KIND_ICON, MaterialGrid } from "@/components/materials/MaterialGrid";
import { useMaterials } from "@/components/materials/useMaterials";
import { useAiState } from "@/lib/ai/status";
import { createExam } from "@/lib/exams/store";
import { KIND_LABELS, type MaterialKind } from "@/lib/materials";
import { plural } from "@/lib/pl";
import { createPresentation } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { createVideo } from "@/lib/videos/store";

type Filter = "all" | MaterialKind;

export default function Home() {
  const [profile] = useProfile();
  const ai = useAiState();
  const hydrated = useHydrated();
  const configured = Boolean(profile.subject);
  const all = useMaterials();
  const [filter, setFilter] = useState<Filter>("all");
  const waiting = all.filter((m) => m.pending > 0);
  const waitingCount = waiting.reduce((n, m) => n + m.pending, 0);
  const shown = filter === "all" ? all : all.filter((m) => m.kind === filter);
  const count = (k: MaterialKind) => all.filter((m) => m.kind === k).length;

  return (
    <div className="sheet mx-auto max-w-[96rem] space-y-12 md:pl-16">
      <div className="stagger space-y-12">
        <section className="max-w-3xl">
          <p className="text-sm font-bold tracking-[0.14em] text-muted uppercase">
            {profile.name ? `Dzień dobry, ${profile.name}` : "Witaj w Nauczyciel Plus"}
          </p>
          <h1 className="mt-2 text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05]">
            AI proponuje.{" "}
            <span className="relative inline-block text-pen">
              Ty decydujesz.
              <svg
                className="pen-stroke absolute -bottom-2 left-0 h-3 w-full"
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
          <p className="mt-5 max-w-[62ch] text-lg text-muted">
            Każde zadanie, slajd i scena filmiku przechodzi przez Twoje ręce: akceptujesz, poprawiasz albo odrzucasz.
          </p>
        </section>

        {hydrated && !configured && (
          <div className="max-w-3xl rounded-xl border border-dashed border-pen bg-card p-4 text-[0.95rem]">
            Zacznij od{" "}
            <Link href="/profil" className="font-semibold text-accent underline">
              ustawienia profilu
            </Link>
            . AI będzie dopasowywać propozycje do Twojego przedmiotu, poziomu i stylu.
          </div>
        )}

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
              {(Object.keys(KIND_LABELS) as MaterialKind[]).map((k) => (
                <button key={k} type="button" className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {KIND_LABELS[k].many} <span className="font-normal opacity-70">{count(k)}</span>
                </button>
              ))}
            </div>
          )}
          {hydrated && shown.length > 0 && <MaterialGrid items={shown} />}
          {hydrated && shown.length === 0 && <StartCards only={filter === "all" ? undefined : filter} />}
        </section>
      </div>

      <p className="text-xs text-muted" data-testid="engine">
        Silnik:{" "}
        {ai.mode === "real"
          ? `prawdziwe AI (OpenAI, model ${ai.status?.model})`
          : ai.mode === "checking"
            ? "sprawdzam…"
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

/** Pusty start: trzy duże karty „zacznij od…”, każda od razu tworzy materiał. */
function StartCards({ only }: { only?: MaterialKind }) {
  const [profile] = useProfile();
  const router = useRouter();
  const create = (kind: MaterialKind) => {
    if (kind === "exam") router.push(`/klasowki/${createExam(profile).id}`);
    if (kind === "presentation") router.push(`/prezentacje/${createPresentation(profile).id}`);
    if (kind === "video") router.push(`/filmiki/${createVideo(profile).id}`);
  };
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      {START.filter((s) => !only || s.kind === only).map((s, i) => {
        const Icon = KIND_ICON[s.kind];
        return (
          <button
            key={s.kind}
            type="button"
            onClick={() => create(s.kind)}
            className="group rounded-2xl border border-dashed border-line-strong bg-card p-5 text-left shadow-[var(--shadow)] transition hover:-translate-y-0.5 hover:border-pen hover:shadow-[var(--shadow-lift)]"
          >
            <span className="flex items-center justify-between">
              <Icon className="h-8 w-8 text-pen" />
              <span className="font-display text-3xl font-bold text-border group-hover:text-pen" aria-hidden>
                {i + 1}
              </span>
            </span>
            <span className="mt-4 block font-display text-xl font-bold">{s.title}</span>
            <span className="mt-1 block text-muted">{s.text}</span>
          </button>
        );
      })}
    </div>
  );
}
