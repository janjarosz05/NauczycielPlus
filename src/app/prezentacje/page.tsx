"use client";

import { useRouter } from "next/navigation";
import { MaterialsPage } from "@/components/materials/MaterialsPage";
import { copyPresentation, createPresentation, deletePresentation } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";

export default function PrezentacjePage() {
  const [profile] = useProfile();
  const router = useRouter();
  return (
    <MaterialsPage
      kind="presentation"
      lead="AI proponuje slajdy, Ty decydujesz."
      createLabel="+ Nowa prezentacja"
      emptyText="Nie masz jeszcze żadnej prezentacji. Tu położy się pierwsza."
      onCreate={() => router.push(`/prezentacje/${createPresentation(profile).id}`)}
      onCopy={(m) => copyPresentation(m.id)}
      onDelete={(m) => deletePresentation(m.id)}
    />
  );
}
