"use client";

import Link from "next/link";
import { useProfile } from "@/lib/profile";
import { useAiState } from "@/lib/ai/status";

export default function Home() {
  const [profile] = useProfile();
  const ai = useAiState();
  const configured = Boolean(profile.subject);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">
        {profile.name ? `Dzień dobry, ${profile.name}` : "Witaj w Nauczyciel Plus"}
      </h1>
      <p className="text-muted">
        Zasada jest jedna: <strong className="text-foreground">AI proponuje, Ty decydujesz.</strong>{" "}
        Każde zadanie, slajd i scena filmiku przechodzi przez Twoje ręce: akceptujesz, poprawiasz albo odrzucasz.
      </p>

      {!configured && (
        <div className="rounded-lg border border-accent bg-card p-4 text-sm">
          Zacznij od <Link href="/profil" className="font-medium text-accent underline">ustawienia profilu</Link>.
          AI będzie dopasowywać propozycje do Twojego przedmiotu, poziomu i stylu.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/klasowki" className="rounded-lg border border-border bg-card p-4 hover:border-accent">
          <div className="font-medium">Klasówki</div>
          <div className="text-sm text-muted">AI proponuje zadania, Ty wybierasz. Eksport do PDF i Worda.</div>
        </Link>
        <Link href="/prezentacje" className="rounded-lg border border-border bg-card p-4 hover:border-accent">
          <div className="font-medium">Prezentacje</div>
          <div className="text-sm text-muted">Najpierw konspekt, potem slajdy. Eksport do PowerPointa.</div>
        </Link>
        <Link href="/filmiki" className="rounded-lg border border-border bg-card p-4 hover:border-accent">
          <div className="font-medium">Filmiki</div>
          <div className="text-sm text-muted">Scenariusz, potem sceny animowane kodem. Zapis do MP4.</div>
        </Link>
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
