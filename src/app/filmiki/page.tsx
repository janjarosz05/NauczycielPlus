"use client";

import { useRouter } from "next/navigation";
import { MaterialsPage } from "@/components/materials/MaterialsPage";
import { useProfile } from "@/lib/profile";
import { copyVideo, createVideo, deleteVideo } from "@/lib/videos/store";

export default function FilmikiPage() {
  const [profile] = useProfile();
  const router = useRouter();
  return (
    <MaterialsPage
      kind="video"
      lead="Krótkie animacje do lekcji. Najpierw scenariusz, potem kod każdej sceny: oglądasz ją i decydujesz."
      createLabel="+ Nowy filmik"
      emptyText="Nie masz jeszcze żadnego filmiku. Zacznij od przycisku „Nowy filmik”."
      onCreate={() => router.push(`/filmiki/${createVideo(profile).id}`)}
      onCopy={(m) => copyVideo(m.id)}
      onDelete={(m) => deleteVideo(m.id)}
    />
  );
}
