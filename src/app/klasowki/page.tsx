"use client";

import { useRouter } from "next/navigation";
import { DocList } from "@/components/DocList";
import { summary } from "@/lib/exams/ops";
import { createExam, deleteExam, useExams } from "@/lib/exams/store";
import { plural } from "@/lib/pl";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";

export default function KlasowkiPage() {
  const hydrated = useHydrated();
  const exams = useExams();
  const [profile] = useProfile();
  const router = useRouter();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Klasówki</h1>
          <p className="text-sm text-muted">AI proponuje zadania, Ty decydujesz, co trafi na kartkę.</p>
        </div>
        <button className="btn-primary" onClick={() => router.push(`/klasowki/${createExam(profile).id}`)}>
          + Nowa klasówka
        </button>
      </div>

      {hydrated && exams.length === 0 && (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
          Nie masz jeszcze żadnej klasówki. Zacznij od przycisku „Nowa klasówka”.
        </div>
      )}

      <DocList
        onDelete={deleteExam}
        items={exams.map((e) => {
          const s = summary(e);
          const where = [e.subject, e.level].filter(Boolean).join(" · ") || "bez przedmiotu";
          const waiting = s.pending > 0 ? ` · ${s.pending} ${plural(s.pending, "czeka", "czekają", "czeka")} na decyzję` : "";
          return {
            id: e.id,
            href: `/klasowki/${e.id}`,
            title: e.title,
            details: `${where} · ${s.kept} ${plural(s.kept, "zadanie", "zadania", "zadań")}, ${s.points} pkt${waiting}`,
            updatedAt: e.updatedAt,
          };
        })}
      />
    </div>
  );
}
