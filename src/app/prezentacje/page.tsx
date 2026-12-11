"use client";

import { useRouter } from "next/navigation";
import { DocList } from "@/components/DocList";
import { plural } from "@/lib/pl";
import { summary } from "@/lib/presentations/ops";
import { createPresentation, deletePresentation, usePresentations } from "@/lib/presentations/store";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";

export default function PrezentacjePage() {
  const hydrated = useHydrated();
  const presentations = usePresentations();
  const [profile] = useProfile();
  const router = useRouter();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Prezentacje</h1>
          <p className="text-sm text-muted">Najpierw układasz konspekt, potem decydujesz o każdym slajdzie.</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => router.push(`/prezentacje/${createPresentation(profile).id}`)}
        >
          + Nowa prezentacja
        </button>
      </div>

      {hydrated && presentations.length === 0 && (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
          Nie masz jeszcze żadnej prezentacji. Zacznij od przycisku „Nowa prezentacja”.
        </div>
      )}

      <DocList
        onDelete={deletePresentation}
        items={presentations.map((p) => {
          const s = summary(p);
          const where = [p.subject, p.level].filter(Boolean).join(" · ") || "bez przedmiotu";
          const stage =
            p.stage === "outline"
              ? `konspekt: ${s.outline} ${plural(s.outline, "punkt", "punkty", "punktów")}`
              : `zaakceptowano ${s.kept} z ${s.outline} ${plural(s.outline, "slajdu", "slajdów", "slajdów")}`;
          return {
            id: p.id,
            href: `/prezentacje/${p.id}`,
            title: p.title,
            details: `${where} · ${stage}`,
            updatedAt: p.updatedAt,
          };
        })}
      />
    </div>
  );
}
