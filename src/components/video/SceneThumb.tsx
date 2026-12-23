"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/looks/ThemeContext";
import { measureWith, paint } from "@/lib/animation/paint";
import { renderFrame, W } from "@/lib/animation/render";
import type { SceneSpec } from "@/lib/animation/scene";
import { useFilmStyle } from "./FilmStyleContext";

/** Nieruchoma klatka z końca sceny (cała treść). Taśma ma ich kilkanaście, więc nic tu nie gra. */
export function SceneThumb({ scene }: { scene: SceneSpec }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const style = useFilmStyle();
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const frame = renderFrame([scene], scene.duration, measureWith(ctx), { fades: false, palette: theme.colors, style });
    paint(ctx, frame, canvas.width / W);
  }, [scene, theme, style]);
  return <canvas ref={ref} width={288} height={162} className="block h-full w-full" />;
}
