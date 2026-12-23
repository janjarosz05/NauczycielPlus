"use client";

import { useRef, useState } from "react";
import { AiError } from "@/components/AiError";
import { Fold } from "@/components/Fold";
import { NumberField } from "@/components/NumberField";
import { plural } from "@/lib/pl";
import type { Video } from "@/lib/types";
import { focusOn } from "@/components/bench/focus";
import type { Up } from "./useSceneRequests";
import type { StoryboardRequest } from "./useStoryboardRequest";

/** Krok 1: o czym filmik i prośba do AI o scenariusz. Sam scenariusz leży na blacie. */
export function TopicPanel({ v, up, ai }: { v: Video; up: Up; ai: StoryboardRequest }) {
  const [confirm, setConfirm] = useState(false);
  const has = v.storyboard.length > 0;
  /** Zatwierdzonego scenariusza AI nie zastąpi: najpierw nauczyciel sam klika „Zmień scenariusz”. */
  const approved = v.stage === "scenes";
  const submit = useRef<HTMLButtonElement>(null);
  const close = () => {
    setConfirm(false);
    setTimeout(() => focusOn(submit.current));
  };
  const text =
    (key: "subject" | "level" | "topic" | "context") => (e: React.ChangeEvent<HTMLInputElement>) =>
      up((x) => ({ ...x, [key]: e.target.value }));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (approved || ai.busy || !v.topic.trim()) return;
        if (has) setConfirm(true);
        else ai.propose();
      }}
    >
      <label className="block font-bold">
        Temat filmiku
        <input autoComplete="off" className="input mt-1 font-normal" placeholder="np. funkcja liniowa" value={v.topic} onChange={text("topic")} />
      </label>
      {approved ? (
        <p className="text-muted">Scenariusz jest zatwierdzony. Żeby ułożyć go od nowa, najpierw go zmień.</p>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <label className="block font-bold">
            Ile scen?
            <NumberField
              min={2}
              max={10}
              step={1}
              className="mt-1 font-normal"
              value={ai.count}
              onChange={(n) => ai.setCount(n ?? ai.count)}
            />
          </label>
          {!confirm && (
            <button
              ref={submit}
              type="submit"
              className={`${has ? "btn" : "btn-go"} film-busy`}
              disabled={!v.topic.trim()}
              aria-disabled={ai.busy || undefined}
            >
              {ai.busy ? "AI pisze scenariusz…" : has ? "Zaproponuj od nowa" : "Poproś AI o scenariusz"}
            </button>
          )}
        </div>
      )}
      {confirm && !approved && (
        <div className="space-y-2 rounded-xl border-2 border-warn p-3">
          <p>To zastąpi obecny scenariusz, także Twoje sceny.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              autoFocus
              onClick={() => {
                close();
                ai.propose();
              }}
            >
              Tak, zaproponuj od nowa
            </button>
            <button type="button" className="btn" onClick={close}>
              Anuluj
            </button>
          </div>
        </div>
      )}
      {!approved && !v.topic.trim() && <p className="text-muted">Najpierw wpisz temat filmiku.</p>}
      {ai.error && <AiError message={ai.error} onRetry={ai.propose} disabled={ai.busy} />}
      {has && (
        <p className="film-hint lg:hidden">
          Scenariusz ma {v.storyboard.length} {plural(v.storyboard.length, "scenę", "sceny", "scen")}. Zobacz go przyciskiem na
          dole{approved ? "." : " i zatwierdź."}
        </p>
      )}
      <Fold
        title="Więcej ustawień"
        hint={[v.subject, v.level, v.context].filter(Boolean).join(" · ") || "przedmiot, klasa, kontekst dla AI"}
        testId="settings-more"
      >
        <label className="block text-sm font-semibold">
          Przedmiot
          <input autoComplete="off" className="input mt-1 font-normal" value={v.subject} onChange={text("subject")} />
        </label>
        <label className="block text-sm font-semibold">
          Klasa / poziom
          <input autoComplete="off" className="input mt-1 font-normal" value={v.level} onChange={text("level")} />
        </label>
        <label className="block text-sm font-semibold">
          Kontekst dla AI (opcjonalnie)
          <input
            autoComplete="off"
            className="input mt-1 font-normal"
            placeholder="np. do obejrzenia w domu przed lekcją"
            value={v.context}
            onChange={text("context")}
          />
        </label>
      </Fold>
    </form>
  );
}
