"use client";

import { Fold } from "@/components/Fold";
import { ThemePicker } from "@/components/looks/ThemePicker";
import { useRef } from "react";
import type { FilmStyle } from "@/lib/animation/styles";
import { plural } from "@/lib/pl";
import type { Theme } from "@/lib/themes";
import type { Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import { FilmStylePicker } from "./FilmStylePicker";
import { focusOn } from "@/components/bench/focus";
import { FromPresentation } from "./FromPresentation";
import type { Up } from "./useSceneRequests";
import type { FilmExport } from "./useFilmExport";

interface Props {
  v: Video;
  up: Up;
  film: FilmExport;
  theme: Theme;
  style: FilmStyle;
  own: readonly Theme[];
  onScenes: () => void;
  onTopic: () => void;
}

/** Krok 3: co trafi do pliku, pobranie i wygląd filmiku. Sam filmik gra na blacie. */
export function SavePanel({ v, up, film, theme, style, own, onScenes, onTopic }: Props) {
  return (
    <div className="space-y-4">
      {v.stage === "scenes" ? (
        <Export v={v} film={film} onScenes={onScenes} />
      ) : (
        <div className="space-y-3">
          <p>
            {v.scenes.length
              ? "Sceny i Twoje decyzje czekają. Zatwierdź scenariusz, żeby do nich wrócić."
              : "Najpierw zatwierdź scenariusz."}
          </p>
          <button type="button" className="btn" onClick={onTopic}>
            Przejdź do scenariusza
          </button>
        </div>
      )}
      <Fold title="Wygląd filmiku" hint={`${style.name} · ${theme.name}`} testId="settings-look">
        <div className="space-y-4">
          <FilmStylePicker onChange={(id) => up((x) => ({ ...x, style: id }))} />
          <ThemePicker
            label="Kolory"
            value={theme.id}
            own={own}
            onChange={(id) => up((x) => ({ ...x, theme: id }))}
            note="Motyw zmienia kolory scen. Motyw na start i własne motywy ustawiasz w profilu."
          />
        </div>
      </Fold>
      {v.fromPresentation && <FromPresentation from={v.fromPresentation} />}
    </div>
  );
}

function Export({ v, film, onScenes }: Pick<Props, "v" | "film" | "onScenes">) {
  const { state, specs } = film;
  const running = state.status === "running";
  const download = useRef<HTMLButtonElement>(null);
  const s = ops.summary(v);
  const left = s.pending + s.missing;
  /** Sceny w filmiku, które powstały do starszej wersji scenariusza. */
  const stale = ops.film(v).filter((f) => ops.isStale(f.scene, f.item)).length;

  return (
    <div className="space-y-3" data-testid="export-panel">
      <p className="text-lg leading-snug">
        {s.kept === 0
          ? "W filmiku nie ma jeszcze żadnej sceny."
          : `Do filmiku ${plural(s.kept, "trafia", "trafiają", "trafia")} ${s.kept} ${plural(s.kept, "scena", "sceny", "scen")}, razem ${ops.formatDuration(s.duration)}, bez dźwięku.`}
      </p>
      {left > 0 && (
        <p className="text-warn">
          {left} {plural(left, "scena bez decyzji nie trafi", "sceny bez decyzji nie trafią", "scen bez decyzji nie trafi")} do
          filmiku.
        </p>
      )}
      {stale > 0 && (
        <p className="text-warn">
          Uwaga: {stale} {plural(stale, "scena", "sceny", "scen")} w filmiku{" "}
          {plural(stale, "powstała", "powstały", "powstało")} do starszej wersji scenariusza.
        </p>
      )}
      {s.invalid > 0 && (
        <p className="text-danger">
          {s.invalid}{" "}
          {plural(
            s.invalid,
            "scena ma błędy i nie trafi do filmiku.",
            "sceny mają błędy i nie trafią do filmiku.",
            "scen ma błędy i nie trafi do filmiku.",
          )}
        </p>
      )}
      {(left > 0 || stale > 0 || s.invalid > 0) && (
        <button type="button" className="btn" onClick={onScenes}>
          Przejdź do scen
        </button>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          ref={download}
          type="button"
          className="btn-go film-busy"
          disabled={specs.length === 0}
          aria-disabled={running || undefined}
          onClick={() => !running && film.run()}
        >
          {running ? "Tworzę plik…" : "Pobierz filmik (MP4)"}
        </button>
        {state.status === "running" && (
          <>
            <progress className="h-2 w-40 accent-[var(--accent)]" max={1} value={state.progress} aria-label="Postęp tworzenia pliku" />
            <span className="tabular-nums text-muted">{Math.round(state.progress * 100)}%</span>
            <button
              type="button"
              className="btn"
              onClick={() => {
                film.cancel();
                focusOn(download.current);
              }}
            >
              Przerwij
            </button>
          </>
        )}
      </div>
      {state.status === "done" && (
        <p className="text-ok" data-testid="export-done">
          Pobrano plik {state.name} ({state.format}).
          {!state.mp4 &&
            " Ta przeglądarka nie umie zapisać MP4. Ten plik otworzysz w Chrome, a po MP4 otwórz aplikację w Chrome na komputerze."}
        </p>
      )}
      {state.status === "error" && (
        <p className="text-danger" role="alert">
          {state.message}
        </p>
      )}
    </div>
  );
}
