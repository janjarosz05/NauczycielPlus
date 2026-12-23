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
      lead="AI proponuje sceny, Ty decydujesz."
      createLabel="+ Nowy filmik"
      emptyText="Nie masz jeszcze żadnego filmiku. Tu położy się pierwszy."
      onCreate={() => router.push(`/filmiki/${createVideo(profile).id}`)}
      onCopy={(m) => copyVideo(m.id)}
      onDelete={(m) => deleteVideo(m.id)}
    />
  );
}
