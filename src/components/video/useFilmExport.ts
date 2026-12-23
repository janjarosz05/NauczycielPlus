"use client";

import { useMemo, useRef, useState } from "react";
import type { FilmStyle } from "@/lib/animation/styles";
import { saveBlob } from "@/lib/export/save";
import { fileBaseName } from "@/lib/export/sheet";
import type { Theme } from "@/lib/themes";
import type { Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";

type ExportState =
  | { status: "idle" }
  | { status: "running"; progress: number }
  | { status: "done"; name: string; format: string; mp4: boolean }
  | { status: "error"; message: string };

/** Zapis filmiku do pliku. Żyje poza panelem, więc zajrzenie do scen nie przerywa zapisu. */
export function useFilmExport(v: Video, theme: Theme, style: FilmStyle) {
  const [state, setState] = useState<ExportState>({ status: "idle" });
  const abort = useRef<AbortController | null>(null);
  const specs = useMemo(() => ops.film(v).map((f) => f.spec), [v]);

  async function run() {
    const controller = new AbortController();
    abort.current = controller;
    setState({ status: "running", progress: 0 });
    try {
      const { encodeVideo } = await import("@/lib/animation/encode");
      const video = await encodeVideo(specs, {
        palette: theme.colors,
        style,
        signal: controller.signal,
        onProgress: (progress) => setState({ status: "running", progress }),
      });
      const name = `${fileBaseName(v.title, "filmik")}.${video.ext}`;
      saveBlob(video.blob, name);
      setState({ status: "done", name, format: video.format, mp4: video.ext === "mp4" });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setState({ status: "idle" });
        return;
      }
      console.error(err);
      const { VideoExportError } = await import("@/lib/animation/encode");
      setState({
        status: "error",
        message: err instanceof VideoExportError ? err.message : "Nie udało się utworzyć pliku. Spróbuj jeszcze raz.",
      });
    }
  }

  return { state, specs, run, cancel: () => abort.current?.abort() };
}

export type FilmExport = ReturnType<typeof useFilmExport>;
