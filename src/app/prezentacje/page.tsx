"use client";

import { useRouter } from "next/navigation";
import { MaterialsPage } from "@/components/materials/MaterialsPage";
import { createPresentation, deletePresentation } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";

export default function PrezentacjePage() {
  const [profile] = useProfile();
  const router = useRouter();
  return (
    <MaterialsPage
      kind="presentation"
      lead="Najpierw układasz konspekt, potem decydujesz o każdym slajdzie."
      createLabel="+ Nowa prezentacja"
      emptyText="Nie masz jeszcze żadnej prezentacji. Zacznij od przycisku „Nowa prezentacja”."
      onCreate={() => router.push(`/prezentacje/${createPresentation(profile).id}`)}
      onDelete={(m) => deletePresentation(m.id)}
    />
  );
}
