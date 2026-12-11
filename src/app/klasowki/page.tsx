"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  const [confirmId, setConfirmId] = useState<string | null>(null);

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

      <ul className="space-y-3">
        {exams.map((e) => {
          const s = summary(e);
          return (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
              <Link href={`/klasowki/${e.id}`} className="min-w-0 flex-1 hover:text-accent">
                <div className="truncate font-medium">{e.title || "Bez tytułu"}</div>
                <div className="text-sm text-muted">
                  {[e.subject, e.level].filter(Boolean).join(" · ") || "bez przedmiotu"} · {s.kept}{" "}
                  {plural(s.kept, "zadanie", "zadania", "zadań")}, {s.points} pkt
                  {s.pending > 0 && ` · ${s.pending} ${plural(s.pending, "czeka", "czekają", "czeka")} na decyzję`}
                </div>
                <div className="text-xs text-muted">Zmieniono: {new Date(e.updatedAt).toLocaleString("pl-PL")}</div>
              </Link>
              {confirmId === e.id ? (
                <div className="flex items-center gap-2 text-sm">
                  Usunąć na zawsze?
                  <button className="btn" onClick={() => deleteExam(e.id)}>
                    Tak, usuń
                  </button>
                  <button className="btn" onClick={() => setConfirmId(null)}>
                    Nie
                  </button>
                </div>
              ) : (
                <button className="btn" onClick={() => setConfirmId(e.id)}>
                  Usuń
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
