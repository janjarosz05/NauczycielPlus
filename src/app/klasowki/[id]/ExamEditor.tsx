"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AiError } from "@/components/AiError";
import { NumberField } from "@/components/NumberField";
import { ExamItemCard } from "@/components/tasks/ExamItemCard";
import { InboxCard } from "@/components/tasks/InboxCard";
import { TaskForm } from "@/components/tasks/TaskForm";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import * as ops from "@/lib/exams/ops";
import { newId, updateExam, useExam } from "@/lib/exams/store";
import { downloadExam, type ExportFormat } from "@/lib/export/download";
import type { SheetVariant } from "@/lib/export/sheet";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { TASK_TYPE_LABELS, type Exam, type TaskDraft, type TaskType, type TeacherProfile } from "@/lib/types";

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
  const up = (fn: (e: Exam) => Exam) => updateExam(exam.id, fn);
  const kept = ops.keptItems(exam);
  const pending = ops.pendingItems(exam);
  const rejected = ops.rejectedItems(exam);
  const s = ops.summary(exam);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/klasowki" className="text-sm text-muted hover:text-foreground">
        ← Wszystkie klasówki
      </Link>

      <SheetSettings exam={exam} up={up} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="space-y-4" aria-labelledby="ai-heading">
          <div>
            <h2 id="ai-heading" className="text-lg font-semibold">
              Propozycje AI
            </h2>
            <p className="text-sm text-muted">AI proponuje. Nic nie trafia do klasówki bez Twojej decyzji.</p>
          </div>
          <Generator exam={exam} profile={profile} up={up} />
          <Inbox exam={exam} profile={profile} up={up} pending={pending} />
          {rejected.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-muted">Odrzucone propozycje ({rejected.length})</summary>
              <ul className="mt-2 space-y-2">
                {rejected.map((p) => (
                  <li key={p.id} className="rounded-md border border-dashed border-border px-3 py-2 text-muted">
                    <span className="line-through">{p.draft.content}</span>
                    {p.rejectionReason && <span> · powód: {p.rejectionReason}</span>}
                    <button className="ml-2 underline" onClick={() => up((e) => ops.restore(e, p.id))}>
                      przywróć
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section className="space-y-4" aria-labelledby="exam-heading">
          <div>
            <h2 id="exam-heading" className="text-lg font-semibold">
              Twoja klasówka
            </h2>
            <p className="text-sm text-muted" data-testid="exam-summary">
              Zadania: {s.kept} · Razem: {s.points} pkt
            </p>
          </div>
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
            />
          ))}
          <AddOwnTask profile={profile} onAdd={(d) => up((e) => ops.append(e, [ops.newOwnTask(newId(), d)]))} />
          <ExportPanel exam={exam} />
        </section>
      </div>
    </div>
  );
}

type Up = (fn: (e: Exam) => Exam) => void;

function SheetSettings({ exam, up }: { exam: Exam; up: Up }) {
  const field = (key: "subject" | "level") => (e: React.ChangeEvent<HTMLInputElement>) =>
    up((x) => ({ ...x, [key]: e.target.value }));
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4" aria-label="Ustawienia arkusza">
      <input
        className="w-full bg-transparent text-2xl font-semibold outline-none"
        aria-label="Tytuł klasówki"
        placeholder="Tytuł klasówki"
        value={exam.title}
        onChange={(e) => up((x) => ({ ...x, title: e.target.value }))}
      />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_8rem]">
        <label className="block text-sm">
          Przedmiot
          <input className="input" value={exam.subject} onChange={field("subject")} />
        </label>
        <label className="block text-sm">
          Klasa / poziom
          <input className="input" value={exam.level} onChange={field("level")} />
        </label>
        <label className="block text-sm">
          Czas (min)
          <NumberField
            min={0}
            allowEmpty
            className="input"
            value={exam.durationMin}
            onChange={(n) => up((x) => ({ ...x, durationMin: n }))}
          />
        </label>
      </div>
      <label className="block text-sm">
        Polecenie dla uczniów (drukowane pod tytułem)
        <textarea
          className="input min-h-16"
          placeholder="np. Pisz czytelnie. W zadaniach zamkniętych zaznacz jedną odpowiedź."
          value={exam.instructions}
          onChange={(e) => up((x) => ({ ...x, instructions: e.target.value }))}
        />
      </label>
    </section>
  );
}

function Generator({ exam, profile, up }: { exam: Exam; profile: TeacherProfile; up: Up }) {
  const [count, setCount] = useState(5);
  const [types, setTypes] = useState<TaskType[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeTypes = types ?? profile.taskTypes;
  const hasItems = exam.items.some((p) => !ops.isOwn(p));

  async function generate() {
    setError("");
    setBusy(true);
    try {
      const drafts = await getProvider().proposeTasks({
        topic: exam.topic,
        count,
        types: activeTypes,
        profile,
        existing: ops.keptItems(exam).map((p) => p.draft),
      });
      up((e) => ops.append(e, drafts.map((d) => ops.newProposal(newId(), d))));
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-3 rounded-lg border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        generate();
      }}
    >
      <label className="block text-sm">
        Temat
        <input
          className="input"
          required
          placeholder="np. fotosynteza"
          value={exam.topic}
          onChange={(e) => up((x) => ({ ...x, topic: e.target.value }))}
        />
      </label>
      <label className="block text-sm">
        Ile propozycji?
        <NumberField
          min={1}
          max={20}
          className="input max-w-24"
          value={count}
          onChange={(n) => setCount(n ?? count)}
        />
      </label>
      <fieldset className="space-y-1">
        <legend className="text-sm">Typy zadań (domyślnie z Twojego profilu)</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
            <label key={t} className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm">
              <input
                type="checkbox"
                checked={activeTypes.includes(t)}
                onChange={() =>
                  setTypes(activeTypes.includes(t) ? activeTypes.filter((x) => x !== t) : [...activeTypes, t])
                }
              />
              {TASK_TYPE_LABELS[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <button className="btn-primary" disabled={busy || !exam.topic.trim() || activeTypes.length === 0}>
        {busy ? "AI przygotowuje propozycje…" : hasItems ? "Poproś o kolejne propozycje" : "Poproś AI o propozycje"}
      </button>
      {error && <AiError message={error} onRetry={generate} disabled={busy} />}
    </form>
  );
}

function Inbox({ exam, profile, up, pending }: { exam: Exam; profile: TeacherProfile; up: Up; pending: ops.Item[] }) {
  const [replacing, setReplacing] = useState(0);
  /** Zamienniki, których AI nie dostarczyło: odrzucone zadanie, powód i komunikat. */
  const [failed, setFailed] = useState<{ item: ops.Item; reason: string; message: string }[]>([]);

  function rejectAndReplace(item: ops.Item, reason: string) {
    up((e) => ops.reject(e, item.id, reason));
    requestReplacement(item, reason);
  }

  async function requestReplacement(item: ops.Item, reason: string) {
    setFailed((f) => f.filter((x) => x.item.id !== item.id));
    setReplacing((n) => n + 1);
    try {
      const [replacement] = await getProvider().proposeTasks({
        topic: exam.topic,
        count: 1,
        types: [item.draft.type],
        profile,
        rejected: [{ draft: item.draft, reason: reason || undefined }],
        existing: ops.keptItems(exam).map((p) => p.draft),
      });
      if (replacement) up((e) => ops.insertAfter(e, item.id, [ops.newProposal(newId(), replacement)]));
    } catch (err) {
      setFailed((f) => [...f, { item, reason, message: aiErrorMessage(err) }]);
    } finally {
      setReplacing((n) => n - 1);
    }
  }

  // Zamiennik ma sens tylko dla zadania, które nadal jest odrzucone (nauczyciel mógł cofnąć decyzję).
  const stillRejected = failed.filter((f) => exam.items.find((x) => x.id === f.item.id)?.decision === "rejected");

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium" data-testid="inbox-summary">
        Czeka na Twoją decyzję: {pending.length}
      </p>
      {pending.map((p) => (
        <InboxCard
          key={p.id}
          item={p}
          onAccept={() => up((e) => ops.accept(e, p.id))}
          onSaveEdit={(d) => up((e) => ops.saveEdit(e, p.id, d))}
          onReject={(reason) => rejectAndReplace(p, reason)}
        />
      ))}
      {replacing > 0 && <p className="text-sm text-muted">AI przygotowuje zamiennik…</p>}
      {stillRejected.map((f) => (
        <AiError
          key={f.item.id}
          message={`Zamiennik odrzuconego zadania nie powstał. ${f.message}`}
          onRetry={() => requestReplacement(f.item, f.reason)}
        />
      ))}
    </div>
  );
}

function AddOwnTask({ profile, onAdd }: { profile: TeacherProfile; onAdd: (d: TaskDraft) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button className="btn" onClick={() => setOpen(true)}>
        + Dodaj własne zadanie
      </button>
    );
  }
  const blank: TaskDraft = {
    type: profile.taskTypes[0] ?? "otwarte",
    content: "",
    answer: "",
    points: 1,
    rationale: "",
  };
  return (
    <div className="rounded-lg border border-accent bg-card p-4">
      <p className="mb-2 text-sm font-medium">Własne zadanie</p>
      <TaskForm
        initial={blank}
        allowTypeChange
        saveLabel="Dodaj do klasówki"
        onSave={(d) => {
          onAdd(d);
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}

function ExportPanel({ exam }: { exam: Exam }) {
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState("");
  const s = ops.summary(exam);

  async function run(variant: SheetVariant, format: ExportFormat) {
    setRunning(`${variant}-${format}`);
    setError("");
    try {
      await downloadExam(exam, variant, format);
    } catch (err) {
      console.error(err);
      setError("Nie udało się utworzyć pliku. Spróbuj jeszcze raz.");
    } finally {
      setRunning(null);
    }
  }

  const button = (variant: SheetVariant, format: ExportFormat) => (
    <button className="btn" disabled={s.kept === 0 || running !== null} onClick={() => run(variant, format)}>
      {running === `${variant}-${format}` ? "Tworzę…" : format === "pdf" ? "PDF" : "Word (DOCX)"}
    </button>
  );

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <h3 className="font-medium">Eksport</h3>
      <p className="text-sm text-muted">
        Do pliku trafiają tylko zadania z sekcji „Twoja klasówka” ({s.kept}, razem {s.points} pkt), w tej kolejności.
        {s.pending > 0 && ` Propozycje czekające na decyzję (${s.pending}) nie trafią do pliku.`}
      </p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="w-full sm:w-36">Arkusz dla ucznia:</span>
        {button("uczen", "pdf")}
        {button("uczen", "docx")}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="w-full sm:w-36">Klucz odpowiedzi:</span>
        {button("klucz", "pdf")}
        {button("klucz", "docx")}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
