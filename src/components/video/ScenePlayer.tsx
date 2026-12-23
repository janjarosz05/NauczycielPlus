"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTheme } from "@/components/looks/ThemeContext";
import { measureWith, paint } from "@/lib/animation/paint";
import { renderFrame, W } from "@/lib/animation/render";
import { totalDuration, type SceneSpec } from "@/lib/animation/scene";
import { formatDuration } from "@/lib/videos/ops";
import { useFilmStyle } from "./FilmStyleContext";

interface Props {
  scenes: SceneSpec[];
  /** Opis obrazu słowami (dla czytników ekranu). */
  label: string;
  /** Przejścia przez tło między scenami (dla całego filmiku). */
  fades?: boolean;
  /** Co widać przed odtworzeniem: koniec sceny (cała treść) albo pierwszą scenę. */
  poster?: "end" | "first";
  /** Zaczyna grać zaraz po pokazaniu, chyba że system prosi o mniej ruchu. */
  autoPlay?: boolean;
}

const calmMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Krótkie sceny w sekundach z dziesiątymi częściami (2,4 / 7,5 s), dłuższe filmiki jako 0:42. */
function clock(t: number, total: number) {
  if (total >= 60) return `${formatDuration(t)} / ${formatDuration(total)}`;
  const s = (v: number) => (Math.floor(v * 10) / 10).toFixed(1).replace(".", ",");
  return `${s(t)} / ${s(total)} s`;
}

/** Odtwarzacz: rysuje klatki silnikiem animacji na płótnie, z przyciskiem i suwakiem czasu. */
export function ScenePlayer({ scenes, label, fades = false, poster = "end", autoPlay = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startFrom = useRef(0);
  const theme = useTheme();
  const style = useFilmStyle();
  const [time, setTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(() => autoPlay && !calmMotion());
  const total = totalDuration(scenes);
  const posterTime = poster === "end" ? total : Math.max(0, (scenes[0]?.duration ?? 0) - 0.5);
  const shown = Math.min(time ?? posterTime, total);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    paint(ctx, renderFrame(scenes, shown, measureWith(ctx), { fades, palette: theme.colors, style }), canvas.width / W);
  }, [scenes, shown, fades, theme, style]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now - startFrom.current * 1000;
      const t = (now - start) / 1000;
      if (t >= total) {
        setTime(total);
        setPlaying(false);
        return;
      }
      setTime(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]);

  function toggle() {
    if (playing) {
      setPlaying(false);
      return;
    }
    startFrom.current = time === null || time >= total - 0.05 ? 0 : time;
    setPlaying(true);
  }

  return (
    <div className="space-y-1.5">
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        role="img"
        aria-label={label}
        data-theme={theme.id}
        data-style={style.id}
        onClick={toggle}
        className="aspect-video h-auto w-full cursor-pointer rounded-md border border-border bg-background"
      />
      <div className="flex items-center gap-3 text-sm">
        <button type="button" className="btn w-11 flex-none justify-center px-0" aria-label={playing ? "Pauza" : "Odtwórz"} onClick={toggle}>
          {playing ? "❚❚" : "▶"}
        </button>
        <input
          type="range"
          aria-label="Przewiń"
          className="min-w-0 flex-1"
          style={{ "--fill": `${total ? (100 * shown) / total : 0}%` } as CSSProperties}
          min={0}
          max={total}
          step={0.05}
          value={shown}
          onChange={(e) => {
            setPlaying(false);
            setTime(Number(e.target.value));
          }}
        />
        <span className="tabular-nums text-muted">{clock(shown, total)}</span>
      </div>
    </div>
  );
}
