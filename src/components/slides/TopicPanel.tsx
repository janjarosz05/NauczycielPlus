"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { AiError } from "@/components/AiError";
import { Fold } from "@/components/Fold";
import { NumberField } from "@/components/NumberField";
import type { Presentation } from "@/lib/types";
import type { useOutlineRequest } from "./useOutlineRequest";
import type { Up } from "./useSlideRequests";

/** Krok 1: o czym lekcja, ile slajdów i prośba do AI o konspekt. */
export function TopicPanel({ p, up, outline }: { p: Presentation; up: Up; outline: ReturnType<typeof useOutlineRequest> }) {
  const { count, setCount, busy, error, propose } = outline;
  const [confirm, setConfirm] = useState(false);
  const text = (key: "subject" | "level" | "topic" | "context") => (e: ChangeEvent<HTMLInputElement>) =>
    up((x) => ({ ...x, [key]: e.target.value }));
  const hasOutline = p.outline.length > 0;
  const actions = useRef<HTMLDivElement>(null);
  /** Po „Anuluj” fokus wraca na przycisk, a po „Tak” (przycisk jest wtedy wyłączony) zostaje w tym miejscu. */
  const answered = useRef(false);
  useEffect(() => {
    if (confirm || !answered.current) return;
    answered.current = false;
    const button = actions.current?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    (button ?? actions.current)?.focus({ preventScroll: true });
  });
  const answer = () => {
    answered.current = true;
    setConfirm(false);
  };

  return (
    <div className="space-y-4">
      <label className="block font-semibold">
        Temat lekcji
        <input autoComplete="off" className="input mt-1 font-normal" placeholder="np. fotosynteza" value={p.topic} onChange={text("topic")} />
      </label>
      <label className="flex items-center justify-between gap-3 font-semibold">
        Ile slajdów z treścią?
        <NumberField min={1} max={15} step={1} className="font-normal" value={count} onChange={(n) => setCount(n ?? count)} />
      </label>

      <div ref={actions} tabIndex={-1}>
        {confirm ? (
          <div className="space-y-2 rounded-xl border-2 border-danger p-3">
            <p>
              To zastąpi obecny konspekt (także Twoje punkty)
              {p.slides.length > 0 && " i usunie przygotowane slajdy razem z Twoimi decyzjami"}.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  answer();
                  propose();
                }}
              >
                Tak, zaproponuj od nowa
              </button>
              <button type="button" className="btn" autoFocus onClick={answer}>
                Anuluj
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={`${hasOutline ? "btn" : "btn-go"} w-full`}
            disabled={busy || !p.topic.trim()}
            onClick={() => (hasOutline ? setConfirm(true) : propose())}
          >
            {busy ? "AI przygotowuje konspekt…" : hasOutline ? "Zaproponuj konspekt od nowa" : "Poproś AI o konspekt"}
          </button>
        )}
      </div>
      {!p.topic.trim() && <p className="text-muted">Najpierw wpisz temat lekcji.</p>}
      {error && <AiError message={error} onRetry={propose} disabled={busy} />}
      {hasOutline && <p className="text-muted lg:hidden">Konspekt jest na kartce. Otworzysz go przyciskiem na dole ekranu.</p>}

      <Fold
        title="Więcej ustawień"
        hint={[p.subject, p.level, p.context].filter(Boolean).join(" · ") || "przedmiot, klasa, kontekst dla AI"}
        testId="settings-more"
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            Przedmiot
            <input autoComplete="off" className="input mt-1" value={p.subject} onChange={text("subject")} />
          </label>
          <label className="block">
            Klasa
            <input autoComplete="off" className="input mt-1" value={p.level} onChange={text("level")} />
          </label>
        </div>
        <label className="block">
          Kontekst dla AI (opcjonalnie)
          <input autoComplete="off" className="input mt-1" placeholder="np. powtórka przed sprawdzianem" value={p.context} onChange={text("context")} />
        </label>
      </Fold>
    </div>
  );
}
