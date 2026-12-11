"use client";

import { useRouter } from "next/navigation";
import { DocList } from "@/components/DocList";
import { plural } from "@/lib/pl";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { formatDuration, summary } from "@/lib/videos/ops";
import { createVideo, deleteVideo, useVideos } from "@/lib/videos/store";

export default function FilmikiPage() {
  const hydrated = useHydrated();
  const videos = useVideos();
  const [profile] = useProfile();
  const router = useRouter();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Filmiki</h1>
          <p className="text-sm text-muted">
            Krótkie animacje do lekcji. Najpierw scenariusz, potem kod każdej sceny: oglądasz ją i decydujesz.
          </p>
        </div>
        <button className="btn-primary" onClick={() => router.push(`/filmiki/${createVideo(profile).id}`)}>
          + Nowy filmik
        </button>
      </div>

      {hydrated && videos.length === 0 && (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
          Nie masz jeszcze żadnego filmiku. Zacznij od przycisku „Nowy filmik”.
        </div>
      )}

      <DocList
        onDelete={deleteVideo}
        items={videos.map((v) => {
          const s = summary(v);
          const where = [v.subject, v.level].filter(Boolean).join(" · ") || "bez przedmiotu";
          const stage =
            v.stage === "storyboard"
              ? `scenariusz: ${s.storyboard} ${plural(s.storyboard, "scena", "sceny", "scen")}`
              : `zaakceptowano ${s.kept} z ${s.storyboard} ${plural(s.storyboard, "sceny", "scen", "scen")} · ${formatDuration(s.duration)}`;
          return { id: v.id, href: `/filmiki/${v.id}`, title: v.title, details: `${where} · ${stage}`, updatedAt: v.updatedAt };
        })}
      />
    </div>
  );
}
