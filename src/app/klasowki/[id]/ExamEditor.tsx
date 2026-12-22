"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useRef } from "react";
import { AddOwnTask } from "@/components/exam/AddOwnTask";
import { CoveragePanel } from "@/components/exam/CoveragePanel";
import { ExamTop } from "@/components/exam/ExamTop";
import { ExportPanel } from "@/components/exam/ExportPanel";
import { Inbox, Waiting } from "@/components/exam/Inbox";
import { askLabel, useGenerator, type Up } from "@/components/exam/useGenerator";
import { ExamItemCard } from "@/components/tasks/ExamItemCard";
import { excerpt, indexMaterial } from "@/lib/exams/material";
import * as ops from "@/lib/exams/ops";
import { newId, updateExam, useExam } from "@/lib/exams/store";
import { plPoints } from "@/lib/pl";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import type { Exam, TeacherProfile } from "@/lib/types";

export function ExamEditor() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const exam = useExam(id);
  const [profile] = useProfile();

  if (!hydrated) return <p className="mx-auto max-w-6xl text-muted">Wczytywanie klasówki…</p>;
  if (!exam) {
    return (
      <div className="mx-auto max-w-3xl space-y-2">
        <p>Nie znaleziono tej klasówki. Klasówki są zapisane tylko w przeglądarce, w której je utworzono.</p>
        <Link href="/klasowki" className="text-accent underline">
          Wróć do listy klasówek
        </Link>
      </div>
    );
  }
  return <Editor exam={exam} profile={profile} />;
}

function Editor({ exam, profile }: { exam: Exam; profile: TeacherProfile }) {
  // Po każdej zmianie logika pilnuje, żeby zadania w klasówce z dwiema grupami miały aktualną wersję B.
  const up: Up = (fn) => updateExam(exam.id, (e) => ops.syncGroupB(fn(e)));
  const kept = ops.keptItems(exam);
  const pending = ops.pendingItems(exam);
  const rejected = ops.rejectedItems(exam);
  const s = ops.summary(exam);
  const inboxRef = useRef<HTMLDivElement>(null);
  const gen = useGenerator(exam, profile, up, inboxRef);
  // Tekst lekcji dzielimy na fragmenty raz na zmianę tekstu, a nie przy każdej karcie zadania.
  const material = useMemo(() => indexMaterial(exam.material), [exam.material]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/klasowki" className="text-sm text-muted hover:text-foreground">
        ← Wszystkie klasówki
      </Link>

      <ExamTop exam={exam} up={up} gen={gen} material={material} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="space-y-4" aria-labelledby="proposals-heading">
          <div ref={inboxRef} className="scroll-mt-20">
            <h2 id="proposals-heading" className="text-lg font-semibold" tabIndex={-1}>
              Propozycje AI
            </h2>
            <p className="text-sm text-muted">AI proponuje. Nic nie trafia do klasówki bez Twojej decyzji.</p>
          </div>
          {gen.busy && <Waiting count={gen.asked} seconds={gen.seconds} />}
          {!gen.busy && pending.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted" data-testid="inbox-empty">
              {exam.items.some((p) => !ops.isOwn(p))
                ? "Wszystkie propozycje mają już Twoją decyzję. Możesz poprosić o kolejne u góry."
                : `Tu pojawią się propozycje AI. Wpisz temat u góry i kliknij „${askLabel(Boolean(material), false)}”.`}
            </div>
          )}
          <Inbox exam={exam} profile={profile} up={up} pending={pending} material={material} />
          <SetAside title="Odrzucone propozycje" items={rejected.filter((p) => !ops.isOwn(p))} up={up} />
        </section>

        <section className="space-y-4" aria-labelledby="exam-heading">
          <div>
            <h2 id="exam-heading" className="text-lg font-semibold">
              Twoja klasówka
            </h2>
            <p className="text-sm text-muted" data-testid="exam-summary">
              Zadania: {s.kept} · Razem: {plPoints(s.points)} pkt
            </p>
          </div>
          {material && kept.length > 0 && <CoveragePanel exam={exam} material={material} gen={gen} />}
          {kept.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted">
              Jeszcze nic tu nie ma. Zaakceptuj propozycje AI albo dodaj własne zadanie.
            </div>
          )}
          {kept.map((p, i) => (
            <ExamItemCard
              key={p.id}
              item={p}
              no={i + 1}
              isFirst={i === 0}
              isLast={i === kept.length - 1}
              onMove={(dir) => up((e) => ops.move(e, p.id, dir))}
              onSaveEdit={(d) => up((e) => ops.saveEdit(e, p.id, d))}
              onTakeOut={() => up((e) => ops.takeOut(e, p.id))}
              onRevertToAi={() => up((e) => ops.revertToAi(e, p.id))}
              material={material}
              groupB={
                exam.groupB
                  ? {
                      onReroll: () => up((e) => ops.rerollVariant(e, p.id)),
                      onSaveEdit: (d) => up((e) => ops.saveVariantEdit(e, p.id, d)),
                      onReset: () => up((e) => ops.resetVariant(e, p.id)),
                      onKeep: () => up((e) => ops.keepVariant(e, p.id)),
                    }
                  : undefined
              }
            />
          ))}
          <SetAside title="Usunięte własne zadania" items={rejected.filter(ops.isOwn)} up={up} />
          <AddOwnTask profile={profile} onAdd={(d) => up((e) => ops.append(e, [ops.newOwnTask(newId(), d)]))} />
          <ExportPanel exam={exam} profile={profile} up={up} />
        </section>
      </div>
    </div>
  );
}

/** Zadania odłożone na bok: odrzucone propozycje albo usunięte własne zadania. Każde można przywrócić. */
function SetAside({ title, items, up }: { title: string; items: ops.Item[]; up: Up }) {
  if (items.length === 0) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted">
        {title} ({items.length})
      </summary>
      <ul className="mt-2 space-y-2">
        {items.map((p) => (
          <li key={p.id} className="rounded-md border border-dashed border-border px-3 py-2 text-muted">
            <span className="line-through">{p.draft.content}</span>
            {p.rejectionReason && <span> · powód: {p.rejectionReason}</span>}
            <button className="ml-2 underline" aria-label={`Przywróć: ${excerpt(p.draft.content, 60)}`} onClick={() => up((e) => ops.restore(e, p.id))}>
              przywróć
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
