"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useAutoAsk } from "@/components/bench/useAutoAsk";
import { Segments, Workbench } from "@/components/bench/Workbench";
import { PrintStep } from "@/components/exam/PrintStep";
import { SheetStage } from "@/components/exam/sheet/SheetStage";
import { TasksStep } from "@/components/exam/TasksStep";
import { TopicStep } from "@/components/exam/TopicStep";
import { useDesk } from "@/components/exam/useDesk";
import { useGenerator, type Up } from "@/components/exam/useGenerator";
import { checkTask } from "@/lib/exams/guard";
import { groundTask, indexMaterial } from "@/lib/exams/material";
import * as ops from "@/lib/exams/ops";
import { updateExam, useExam } from "@/lib/exams/store";
import { buildSheet, type Group, type SheetVariant } from "@/lib/export/sheet";
import { plural } from "@/lib/pl";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import type { Exam, TeacherProfile } from "@/lib/types";

export function ExamEditor() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const exam = useExam(id);
  const [profile] = useProfile();

  if (!hydrated) return <p className="px-6 py-10 text-muted">Wczytywanie klasówki…</p>;
  if (!exam) {
    return (
      <div className="space-y-3 px-6 py-10">
        <p>Nie znaleziono tej klasówki. Klasówki są zapisane tylko w przeglądarce, w której je utworzono.</p>
        <Link href="/klasowki" className="font-semibold underline">
          Wróć do listy klasówek
        </Link>
      </div>
    );
  }
  return <Editor exam={exam} profile={profile} />;
}

type StepId = "topic" | "tasks" | "print";

const VIEWS: { id: SheetVariant; label: string }[] = [
  { id: "uczen", label: "Arkusz" },
  { id: "klucz", label: "Klucz" },
  { id: "dostosowany", label: "Dostosowany" },
];

function Editor({ exam, profile }: { exam: Exam; profile: TeacherProfile }) {
  // Po każdej zmianie logika pilnuje, żeby zadania w klasówce z dwiema grupami miały aktualną wersję B.
  const up: Up = (fn) => updateExam(exam.id, (e) => ops.syncGroupB(fn(e)));
  const [step, setStep] = useState<StepId>(exam.items.length > 0 ? "tasks" : "topic");
  const [view, setView] = useState<SheetVariant>("uczen");
  const [shownGroup, setGroup] = useState<Group>("A");
  const group = exam.groupB ? shownGroup : undefined;
  /** Kliknięcie zadania na kartce, zdjęcie go i „Pobierz”: na telefonie każde wraca z kartki do panelu. */
  const [picks, setPicks] = useState(0);

  const kept = ops.keptItems(exam);
  const pending = ops.pendingItems(exam);
  const desk = useDesk(pending.map((p) => p.id));
  /** Klucz albo wersja dostosowana zostają na kartce tylko przy wydruku: decyzje zapadają na zwykłym arkuszu. */
  const goStep = (id: StepId) => {
    if (step === "print" && id !== "print") setView("uczen");
    setStep(id);
  };
  const gen = useGenerator(exam, profile, up, () => goStep("tasks"));
  useAutoAsk(() => void gen.generate());

  // Tekst lekcji dzielimy na fragmenty raz na zmianę tekstu, a nie przy każdej karcie zadania.
  const material = useMemo(() => indexMaterial(exam.material), [exam.material]);
  const sheet = useMemo(
    () => buildSheet(exam, { group, gradeScale: profile.gradeScale, style: profile.sheetStyle }),
    [exam, group, profile.gradeScale, profile.sheetStyle],
  );
  const flagged = (p: ops.Item) => {
    const d = ops.draftFor(p, group ?? "A");
    return [...checkTask(d), ...(material ? groundTask(d, material).checks : [])].some((c) => c.status === "problem");
  };
  const proposal = step === "tasks" ? (pending.find((p) => p.id === desk.proposal)?.draft ?? null) : null;

  const pick = (id: string, edit: boolean) => {
    goStep("tasks");
    if (edit) desk.edit(id);
    else desk.select(id);
    setPicks((n) => n + 1);
  };

  return (
    <Workbench<StepId>
      area="exam"
      back={{ href: "/klasowki", label: "Klasówki" }}
      title={{ value: exam.title, label: "Tytuł klasówki", onChange: (title) => up((x) => ({ ...x, title })) }}
      meta={["Klasówka", exam.subject, exam.level].filter(Boolean).join(" · ")}
      tools={
        <>
          {exam.groupB && (
            <Segments
              label="Grupa na kartce"
              options={[
                { id: "A", label: "A" },
                { id: "B", label: "B" },
              ]}
              value={shownGroup}
              onChange={setGroup}
            />
          )}
          <Segments label="Co widać na kartce" options={VIEWS} value={view} onChange={setView} />
        </>
      }
      action={
        kept.length > 0 && step !== "print" ? (
          <button
            type="button"
            className="btn-desk"
            onClick={() => {
              goStep("print");
              setPicks((n) => n + 1);
            }}
          >
            ↓ Pobierz
          </button>
        ) : undefined
      }
      steps={[
        { id: "topic", label: "Temat", done: exam.items.length > 0 },
        { id: "tasks", label: "Zadania", done: kept.length > 0 && pending.length === 0, waiting: pending.length },
        { id: "print", label: "Wydruk" },
      ]}
      step={step}
      onStep={goStep}
      stageName="kartkę"
      stageNote={kept.length ? `${kept.length} ${plural(kept.length, "zadanie", "zadania", "zadań")}` : undefined}
      panelKey={picks ? `${picks}` : null}
      stage={
        <SheetStage
          model={sheet}
          variant={view}
          items={kept.map((p) => ({ id: p.id, problem: flagged(p) }))}
          proposal={proposal}
          selected={step === "tasks" ? desk.task : null}
          fresh={desk.fresh}
          onSelect={(id) => pick(id, false)}
          onEdit={(id) => pick(id, true)}
          onMove={(id, dir) => up((e) => ops.move(e, id, dir))}
          onTakeOut={(id) => {
            up((e) => ops.takeOut(e, id));
            desk.takeOut(id);
            setPicks((n) => n + 1);
          }}
        />
      }
    >
      {step === "topic" && (
        <TopicStep
          exam={exam}
          up={up}
          gen={gen}
          material={material}
          onOwn={() => {
            desk.setAdding(true);
            goStep("tasks");
          }}
        />
      )}
      {step === "tasks" && (
        <TasksStep
          exam={exam}
          profile={profile}
          up={up}
          gen={gen}
          material={material}
          desk={desk}
          onTopicStep={() => goStep("topic")}
          onPrintStep={() => goStep("print")}
        />
      )}
      {step === "print" && (
        <PrintStep
          exam={exam}
          profile={profile}
          up={up}
          model={sheet}
          onView={(variant, g) => {
            setView(variant);
            if (g) setGroup(g);
          }}
          onTasksStep={() => goStep("tasks")}
        />
      )}
    </Workbench>
  );
}
