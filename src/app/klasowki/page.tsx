"use client";

import { useRouter } from "next/navigation";
import { MaterialsPage } from "@/components/materials/MaterialsPage";
import { copyExam, createExam, deleteExam } from "@/lib/exams/store";
import { useProfile } from "@/lib/profile";

export default function KlasowkiPage() {
  const [profile] = useProfile();
  const router = useRouter();
  return (
    <MaterialsPage
      kind="exam"
      lead="AI proponuje zadania, Ty decydujesz, co trafi na kartkę."
      createLabel="+ Nowa klasówka"
      emptyText="Nie masz jeszcze żadnej klasówki. Zacznij od przycisku „Nowa klasówka”."
      onCreate={() => router.push(`/klasowki/${createExam(profile).id}`)}
      onCopy={(m) => copyExam(m.id)}
      onDelete={(m) => deleteExam(m.id)}
    />
  );
}
