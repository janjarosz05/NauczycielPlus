/**
 * Zapis filmiku do pliku wideo, w całości w przeglądarce (bez serwera).
 *
 * Klatka po klatce: silnik liczy kształty -> malarz rysuje je na płótnie -> koder wideo
 * przeglądarki (WebCodecs) kompresuje klatkę -> mediabunny układa klatki w plik MP4 albo WebM.
 * Dzięki temu film jest dokładnie taki jak podgląd, bez gubienia klatek.
 */
import { paint, measureWith } from "./paint";
import { H, renderFrame, W, type Palette } from "./render";
import { totalDuration, type SceneSpec } from "./scene";
import type { FilmStyle } from "./styles";

export const FPS = 30;

/** Błąd, który da się pokazać nauczycielowi tak, jak jest. */
export class VideoExportError extends Error {}

export interface EncodedVideo {
  blob: Blob;
  ext: "mp4" | "webm";
  /** Opis formatu dla nauczyciela, np. „MP4 (H.264)”. */
  format: string;
}

const nextTask = () => new Promise<void>((r) => setTimeout(r, 0));

export async function encodeVideo(
  scenes: SceneSpec[],
  opts: { onProgress?: (fraction: number) => void; signal?: AbortSignal; palette?: Palette; style?: FilmStyle } = {},
): Promise<EncodedVideo> {
  if (!scenes.length) throw new VideoExportError("Filmik nie ma jeszcze żadnej zaakceptowanej sceny.");
  if (typeof VideoEncoder === "undefined") {
    throw new VideoExportError(
      typeof isSecureContext !== "undefined" && !isSecureContext
        ? "Zapis filmiku działa tylko na stronie otwartej przez https (albo na localhost)."
        : "Ta przeglądarka nie umie zapisywać filmów. Użyj aktualnego Chrome, Edge, Firefoxa albo Safari.",
    );
  }

  const mb = await import("mediabunny");
  const codec = await mb.getFirstEncodableVideoCodec(["avc", "vp9", "vp8"], { width: W, height: H, frameRate: FPS });
  if (!codec) throw new VideoExportError("Ta przeglądarka nie obsługuje kodowania wideo. Spróbuj w Chrome albo Edge.");
  const mp4 = codec === "avc";

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new VideoExportError("Nie udało się przygotować płótna do rysowania klatek.");
  const measure = measureWith(ctx);

  const output = new mb.Output({
    format: mp4 ? new mb.Mp4OutputFormat({ fastStart: "in-memory" }) : new mb.WebMOutputFormat(),
    target: new mb.BufferTarget(),
  });
  const source = new mb.CanvasSource(canvas, { codec, quality: mb.QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();

  const frames = Math.round(totalDuration(scenes) * FPS);
  let reported = -1;
  try {
    for (let i = 0; i < frames; i++) {
      if (opts.signal?.aborted) throw new DOMException("Przerwano", "AbortError");
      const t = i / FPS;
      paint(ctx, renderFrame(scenes, t, measure, { palette: opts.palette, style: opts.style }));
      await source.add(t, 1 / FPS);
      const pct = Math.floor((i / frames) * 100);
      if (pct !== reported) {
        reported = pct;
        opts.onProgress?.(i / frames);
        await nextTask(); // oddajemy na chwilę przeglądarce, żeby pasek postępu się odświeżył
      }
    }
    await output.finalize();
  } catch (err) {
    await output.cancel().catch(() => {});
    throw err;
  }
  opts.onProgress?.(1);

  const buffer = output.target.buffer;
  if (!buffer) throw new VideoExportError("Plik wideo wyszedł pusty. Spróbuj jeszcze raz.");
  return {
    blob: new Blob([buffer], { type: mp4 ? "video/mp4" : "video/webm" }),
    ext: mp4 ? "mp4" : "webm",
    format: mp4 ? "MP4 (H.264)" : `WebM (${codec.toUpperCase()})`,
  };
}
