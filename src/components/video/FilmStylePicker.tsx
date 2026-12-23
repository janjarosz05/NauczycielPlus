"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTheme } from "@/components/looks/ThemeContext";
import { measureWith, paint } from "@/lib/animation/paint";
import { renderFrame, W } from "@/lib/animation/render";
import type { SceneSpec } from "@/lib/animation/scene";
import { FILM_STYLES, filmStyle, type FilmStyle } from "@/lib/animation/styles";
import { useFilmStyle } from "./FilmStyleContext";
import { ScenePlayer } from "./ScenePlayer";

/** Krótki filmik na próbę: tytuł, schemat, lista. Widać na nim tło, ramki, ruch tekstu i dwa przejścia. */
const SAMPLE: SceneSpec[] = [
  { kind: "plansza", title: "Unia lubelska", subtitle: "Dlaczego dwa państwa stały się jednym?", duration: 3 },
  { kind: "schemat", title: "Od przyczyny do skutku", items: ["Zagrożenie ze strony Moskwy", "Sejm w Lublinie", "Rzeczpospolita"], duration: 5 },
  { kind: "punkty", title: "Co było wspólne?", items: ["Jeden król", "Jeden sejm", "Jedna moneta"], duration: 4.5 },
];

/** Miniatura pokazuje lewy górny róg klatki w powiększeniu: tam widać tytuł, tło i ramkę, a w całym kadrze by zginęły. */
const CROP = 0.72;

/** Miniatura: prawdziwa klatka z silnika filmików, więc wygląda tak jak gotowy filmik. */
function Thumb({ style }: { style: FilmStyle }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const scene = SAMPLE[1];
    paint(ctx, renderFrame([scene], scene.duration, measureWith(ctx), { fades: false, palette: theme.colors, style }), canvas.width / (W * CROP));
  }, [style, theme]);
  return <canvas ref={ref} width={480} height={270} className="block aspect-video h-auto w-full rounded" aria-hidden />;
}

/** Wybór stylu filmiku. Pod miniaturami od razu gra próbka, bo styl to przede wszystkim ruch. */
export function FilmStylePicker({ onChange }: { onChange: (id: string) => void }) {
  const name = useId();
  const selected = useFilmStyle();
  const [picked, setPicked] = useState(false);
  return (
    <fieldset className="space-y-2" data-testid="film-style-picker">
      <legend className="text-sm font-medium">Styl</legend>
      <p className="text-sm text-muted">Styl zmienia tło, ramki, ruch tekstu i przejścia między scenami. Treść i czas zostają te same.</p>
      <div className="grid grid-cols-2 gap-2 min-[26rem]:grid-cols-3">
        {FILM_STYLES.map((s) => (
          <label key={s.id} className="block cursor-pointer text-center text-sm" title={s.hint} data-film-style={s.id}>
            <input
              type="radio"
              className="peer sr-only"
              name={name}
              value={s.id}
              checked={s.id === selected.id}
              onChange={() => {
                setPicked(true);
                onChange(s.id);
              }}
            />
            <span className="block rounded-md border-2 border-transparent p-0.5 peer-checked:border-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
              <span className="block rounded border border-border">
                <Thumb style={filmStyle(s.id)} />
              </span>
            </span>
            <span className="mt-1 block truncate text-muted peer-checked:font-semibold peer-checked:text-foreground">{s.name}</span>
          </label>
        ))}
      </div>
      <p className="text-sm text-muted" aria-live="polite" data-testid="film-style-hint">
        <strong className="font-medium text-foreground">{selected.name}.</strong> {selected.hint}
      </p>
      <div className="max-w-md">
        <ScenePlayer key={selected.id} scenes={SAMPLE} fades poster="first" autoPlay={picked} label={`Próbka stylu „${selected.name}”: tytuł, schemat i lista`} />
      </div>
    </fieldset>
  );
}
