"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ThemeProvider } from "@/components/looks/ThemeContext";
import { FilmStyleProvider } from "@/components/video/FilmStyleContext";
import { VideoWorkbench } from "@/components/video/VideoWorkbench";
import { filmStyle } from "@/lib/animation/styles";
import { profileOwnThemes, useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { resolveTheme } from "@/lib/themes";
import { useVideo } from "@/lib/videos/store";

export function VideoEditor() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const video = useVideo(id);
  const [profile] = useProfile();

  if (!hydrated) return <p className="mx-auto max-w-4xl p-4 text-muted">Wczytywanie filmiku…</p>;
  if (!video) {
    return (
      <div className="mx-auto max-w-3xl space-y-2 p-4">
        <p>Nie znaleziono tego filmiku. Filmiki są zapisane tylko w przeglądarce, w której je utworzono.</p>
        <Link href="/filmiki" className="text-accent underline">
          Wróć do listy filmików
        </Link>
      </div>
    );
  }

  // Motyw wybrany przy tym filmiku, a gdy go nie ma, domyślny z profilu.
  const own = profileOwnThemes(profile);
  const theme = resolveTheme(video.theme, profile.theme, own);
  const style = filmStyle(video.style);

  return (
    <ThemeProvider theme={theme}>
      <FilmStyleProvider style={style}>
        <VideoWorkbench key={video.id} v={video} profile={profile} theme={theme} style={style} own={own} />
      </FilmStyleProvider>
    </ThemeProvider>
  );
}
