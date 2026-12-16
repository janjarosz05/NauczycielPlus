"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AiError } from "@/components/AiError";
import { Fold } from "@/components/Fold";
import { NumberField } from "@/components/NumberField";
import { SheetStylePicker } from "@/components/looks/SheetStylePicker";
import { ExamItemCard } from "@/components/tasks/ExamItemCard";
import { InboxCard } from "@/components/tasks/InboxCard";
import { TaskForm } from "@/components/tasks/TaskForm";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import { coverage, excerpt, indexMaterial, MATERIAL_MAX, type MaterialIndex } from "@/lib/exams/material";
import * as ops from "@/lib/exams/ops";
import { newId, updateExam, useExam } from "@/lib/exams/store";
import { downloadExam, type ExportFormat } from "@/lib/export/download";
import { buildSheet, gradeLines, gradeNote, type Group, type SheetVariant } from "@/lib/export/sheet";
import { plural } from "@/lib/pl";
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
  // Po każdej zmianie logika pilnuje, żeby zadania w klasówce z dwiema grupami miały aktualną wersję B.
  const up = (fn: (e: Exam) => Exam) => updateExam(exam.id, (e) => ops.syncGroupB(fn(e)));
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
          <AddOwnTask profile={profile} onAdd={(d) => up((e) => ops.append(e, [ops.newOwnTask(newId(), d)]))} />
          <ExportPanel exam={exam} profile={profile} up={up} />
        </section>
      </div>
    </div>
  );
}

type Up = (fn: (e: Exam) => Exam) => void;

/**
 * Grupy A i B. Grupę B tworzy logika na kliknięcie nauczyciela: zmienia liczby tam, gdzie sama
 * umie policzyć klucz, przestawia odpowiedzi zadań zamkniętych, a resztę zostawia i mówi dlaczego.
 */
function GroupPanel({ exam, up }: { exam: Exam; up: Up }) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const kept = ops.keptItems(exam).length;

  if (!exam.groupB) {
    return (
      <div className="space-y-2 text-sm" data-testid="group-panel">
        <h3 className="font-medium">Grupy A i B</h3>
        <p className="text-muted">
          Grupa B dostaje inne liczby tam, gdzie logika sama policzy klucz, i inną kolejność odpowiedzi w zadaniach
          zamkniętych.
        </p>
        <button className="btn-primary" disabled={kept === 0} onClick={() => up(ops.createGroupB)}>
          Utwórz grupę B
        </button>
      </div>
    );
  }

  const b = ops.groupBSummary(exam);
  const parts = [
    b.numbers > 0 && `inne liczby: ${b.numbers}`,
    b.options > 0 && `inna kolejność odpowiedzi: ${b.options}`,
    b.own > 0 && `Twoja wersja: ${b.own}`,
    b.same > 0 && `bez zmian: ${b.same}`,
  ].filter(Boolean);
  return (
    <div className="space-y-2 text-sm" data-testid="group-panel">
      <h3 className="font-medium">Grupy A i B</h3>
      <p data-testid="group-b-summary">
        {parts.length ? `Grupa B: ${parts.join(" · ")}.` : "Grupa B jest pusta: dodaj zadania do klasówki."}
      </p>
      {b.same > 0 && (
        <p className="text-amber-700">
          {b.same} {plural(b.same, "zadanie jest takie samo", "zadania są takie same", "zadań jest takich samych")} w obu
          grupach. Przy każdym jest napisane dlaczego i możesz wpisać własną wersję.
        </p>
      )}
      <p className="text-muted">
        Wersję B każdego zadania widzisz pod zadaniem. Punkty są takie same w obu grupach, a nowe zadania od razu
        dostają wersję B.
      </p>
      {confirmRemove ? (
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Usunąć grupę B{b.own > 0 ? ` razem z Twoimi wersjami zadań (${b.own})` : ""}?
          </span>
          <button
            className="btn-primary"
            onClick={() => {
              up(ops.removeGroupB);
              setConfirmRemove(false);
            }}
          >
            Tak, usuń grupę B
          </button>
          <button className="btn" onClick={() => setConfirmRemove(false)}>
            Anuluj
          </button>
        </div>
      ) : (
        <button className="btn" onClick={() => setConfirmRemove(true)}>
          Usuń grupę B
        </button>
      )}
    </div>
  );
}

type Gen = ReturnType<typeof useGenerator>;

/**
 * Prośba do AI o zadania. Stan jest tu, a nie w formularzu, bo widać go w dwóch miejscach:
 * przycisk u góry i postęp w kolumnie propozycji.
 */
function useGenerator(exam: Exam, profile: TeacherProfile, up: Up, inboxRef: React.RefObject<HTMLDivElement | null>) {
  const [count, setCount] = useState(5);
  const [types, setTypes] = useState<TaskType[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  /** Fragmenty tekstu lekcji z ostatniej prośby: „Spróbuj jeszcze raz” prosi o to samo. */
  const lastFocus = useRef<string[] | undefined>(undefined);
  /** Ile propozycji AI właśnie układa (przy prośbie o pominięte fragmenty: tyle, ile fragmentów). */
  const [asked, setAsked] = useState(count);
  const activeTypes = types ?? profile.taskTypes;
  const hasItems = exam.items.some((p) => !ops.isOwn(p));

  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [busy]);

  /** Przewija do propozycji, gdy nie są widoczne: nauczyciel ma od razu zobaczyć, że coś się dzieje. */
  function showInbox() {
    const el = inboxRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.top >= 0 && box.top < window.innerHeight * 0.6) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }

  /** `focus`: fragmenty tekstu lekcji bez zadań; AI układa wtedy po jednym zadaniu z każdego (najwyżej 8). */
  async function generate(focus?: string[]) {
    lastFocus.current = focus;
    const n = focus?.length ? Math.min(focus.length, MAX_FOCUS) : count;
    setAsked(n);
    setError("");
    setSeconds(0);
    setBusy(true);
    requestAnimationFrame(showInbox);
    const topic = exam.topic.trim();
    const material = exam.material?.trim();
    try {
      const drafts = await getProvider().proposeTasks({
        topic: exam.topic,
        count: n,
        types: activeTypes,
        profile: profileForMaterial(profile, exam),
        existing: ops.keptItems(exam).map((p) => p.draft),
        ...(material ? { material, ...(focus?.length ? { focus: focus.slice(0, MAX_FOCUS) } : {}) } : {}),
      });
      up((e) => ({
        ...ops.append(e, drafts.map((d) => ops.newProposal(newId(), d))),
        // Klasówka bez własnego tytułu dostaje temat: na wydruku i na liście lepiej niż „Nowa klasówka”.
        title: isDefaultTitle(e.title) && topic ? capitalize(topic) : e.title,
      }));
      requestAnimationFrame(() => {
        showInbox();
        document.getElementById("proposals-heading")?.focus({ preventScroll: true });
      });
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const retry = () => generate(lastFocus.current);

  return { count, setCount, activeTypes, setTypes, busy, error, seconds, hasItems, generate, retry, asked };
}

/** Najwięcej pominiętych fragmentów w jednej prośbie: więcej propozycji naraz trudno przejrzeć. */
const MAX_FOCUS = 8;

/** Napis na głównym przycisku: z tekstem lekcji mówi, że zadania będą z tego tekstu. */
const askLabel = (withMaterial: boolean, more: boolean) =>
  withMaterial
    ? more
      ? "Poproś o kolejne zadania z tekstu"
      : "Poproś AI o zadania z tekstu lekcji"
    : more
      ? "Poproś o kolejne propozycje"
      : "Poproś AI o propozycje";

const isDefaultTitle = (title: string) => !title.trim() || title.trim() === "Nowa klasówka";
const capitalize = (t: string) => t.charAt(0).toLocaleUpperCase("pl") + t.slice(1);

/**
 * Góra klasówki: tytuł, temat i jeden przycisk do AI. To wystarcza na start. Przedmiot i klasa
 * przychodzą z profilu, więc razem z resztą rzadszych ustawień czekają pod „Więcej ustawień”.
 */
function ExamTop({ exam, up, gen, material }: { exam: Exam; up: Up; gen: Gen; material: MaterialIndex | null }) {
  const field = (key: "subject" | "level") => (e: React.ChangeEvent<HTMLInputElement>) =>
    up((x) => ({ ...x, [key]: e.target.value }));
  const typeNames = gen.activeTypes.map((t) => TASK_TYPE_LABELS[t].replace(/ \(.*\)$/, "").toLowerCase());
  const hint = [exam.subject, exam.level, typeNames.join(", ") || "brak typów zadań", exam.durationMin ? `${exam.durationMin} min` : ""]
    .filter(Boolean)
    .join(" · ");
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4" aria-label="Ustawienia klasówki">
      <input
        className="w-full bg-transparent font-display text-2xl font-bold outline-none sm:text-[1.75rem]"
        aria-label="Tytuł klasówki"
        placeholder="Tytuł klasówki"
        value={exam.title}
        onChange={(e) => up((x) => ({ ...x, title: e.target.value }))}
      />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void gen.generate();
        }}
      >
        <label className="block min-w-[min(100%,18rem)] flex-1 text-sm font-medium">
          Temat
          <input
            className="input mt-1"
            required
            placeholder="np. ułamki zwykłe"
            value={exam.topic}
            onChange={(e) => up((x) => ({ ...x, topic: e.target.value }))}
          />
        </label>
        <label className="block w-28 text-sm font-medium">
          Ile propozycji?
          <NumberField min={1} max={20} className="input mt-1" value={gen.count} onChange={(n) => gen.setCount(n ?? gen.count)} />
        </label>
        <button className="btn-primary min-h-10" disabled={gen.busy || !exam.topic.trim() || gen.activeTypes.length === 0}>
          {gen.busy ? "AI przygotowuje propozycje…" : askLabel(Boolean(material), gen.hasItems)}
        </button>
      </form>
      {gen.activeTypes.length === 0 && (
        <p className="text-sm text-amber-700">Zaznacz co najmniej jeden typ zadań w „Więcej ustawień”.</p>
      )}
      {gen.error && <AiError message={gen.error} onRetry={gen.retry} disabled={gen.busy} />}
      <MaterialFold exam={exam} up={up} material={material} />
      <Fold title="Więcej ustawień" hint={hint} testId="exam-more">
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
        <fieldset className="space-y-1">
          <legend className="text-sm">Typy zadań (domyślnie z Twojego profilu)</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
              <label key={t} className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={gen.activeTypes.includes(t)}
                  onChange={() =>
                    gen.setTypes(gen.activeTypes.includes(t) ? gen.activeTypes.filter((x) => x !== t) : [...gen.activeTypes, t])
                  }
                />
                {TASK_TYPE_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>
      </Fold>
    </section>
  );
}

/**
 * Tekst lekcji: nauczyciel wkleja to, z czego uczniowie się uczyli, a AI układa zadania tylko z tego.
 * Domyślnie zwinięty (klasówka z samego tematu działa jak dotąd); z tekstem otwiera się sam.
 */
function MaterialFold({ exam, up, material }: { exam: Exam; up: Up; material: MaterialIndex | null }) {
  const helpId = useId();
  const text = exam.material ?? "";
  const n = material?.passages.length ?? 0;
  const fragments = `${n} ${plural(n, "fragment", "fragmenty", "fragmentów")}`;
  return (
    <Fold
      title="Tekst lekcji"
      hint={material ? `${fragments} · zadania tylko z tego tekstu` : "opcjonalnie · wklej fragment podręcznika, a zadania będą tylko z niego"}
      open={Boolean(material)}
      testId="exam-material"
    >
      <p id={helpId} className="text-sm">
        Wklej tekst, z którego uczniowie się uczyli: fragment podręcznika, notatkę z lekcji albo źródło. AI ułoży zadania
        tylko z niego i przy każdym poda zdanie, z którego je wzięło. Logika sprawdzi, czy to zdanie naprawdę jest w
        tekście i czy daty, liczby i nazwy z zadania w nim są.
      </p>
      <textarea
        className="input min-h-44 leading-relaxed"
        aria-label="Tekst lekcji"
        aria-describedby={helpId}
        maxLength={MATERIAL_MAX}
        placeholder="np. W 1569 r. na sejmie w Lublinie Korona Królestwa Polskiego i Wielkie Księstwo Litewskie zawarły unię realną…"
        value={text}
        onChange={(e) => up((x) => ({ ...x, material: e.target.value }))}
      />
      <p className="text-xs text-muted tabular-nums" data-testid="material-count">
        {text.length.toLocaleString("pl-PL")} z {MATERIAL_MAX.toLocaleString("pl-PL")} znaków
        {material ? ` · ${fragments}: akapit to fragment, a długi akapit dzieli się na kilka` : ""}. Tekst zostaje w tej
        klasówce, a do AI trafia tylko z prośbą o zadania.
      </p>
    </Fold>
  );
}

/**
 * Pokrycie tekstu lekcji: z których fragmentów są zadania w klasówce. Odcinek na fragment i to samo słowami;
 * fragmenty bez zadań można jednym kliknięciem oddać AI do ułożenia zadań.
 */
function CoveragePanel({ exam, material, gen }: { exam: Exam; material: MaterialIndex; gen: Gen }) {
  const kept = coverage(
    ops.keptItems(exam).map((p) => p.draft),
    material,
  );
  const waiting = coverage(
    ops.pendingItems(exam).map((p) => p.draft),
    material,
  );
  const keptMissing = new Set(kept.uncovered.map((p) => p.index));
  const waitingMissing = new Set(waiting.uncovered.map((p) => p.index));
  const state = (i: number) => (!keptMissing.has(i) ? "kept" : !waitingMissing.has(i) ? "pending" : "none");
  const total = material.passages.length;
  const missing = kept.uncovered.filter((p) => waitingMissing.has(p.index));
  const asked = Math.min(missing.length, MAX_FOCUS);

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-sm" data-testid="coverage">
      <p>
        <strong className="font-semibold">Tekst lekcji:</strong> zadania w klasówce sprawdzają {kept.covered} z {total}{" "}
        {plural(total, "fragmentu", "fragmentów", "fragmentów")}.
      </p>
      <div className="coverage-strip" aria-hidden>
        {material.passages.map((p) => (
          <span key={p.index} data-state={state(p.index)} title={`Fragment ${p.index + 1}`} />
        ))}
      </div>
      {kept.uncovered.length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted">Fragmenty bez zadań w klasówce ({kept.uncovered.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {kept.uncovered.map((p) => (
              <li key={p.index} className="text-muted">
                <span className="font-semibold text-foreground">Fragment {p.index + 1}</span>
                {!waitingMissing.has(p.index) && " (czeka propozycja)"}: {excerpt(p.text, 140)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {missing.length > 0 ? (
        <button className="btn" disabled={gen.busy} onClick={() => void gen.generate(missing.map((p) => p.text))}>
          Poproś AI o {asked} {plural(asked, "zadanie", "zadania", "zadań")} z pominiętych fragmentów
        </button>
      ) : (
        kept.uncovered.length > 0 && (
          <p className="text-muted">Pozostałe fragmenty mają już propozycje, które czekają na Twoją decyzję.</p>
        )
      )}
    </div>
  );
}

/** Miejsce na propozycje, zanim przyjdą: widać, że AI pracuje i od ilu sekund. */
function Waiting({ count, seconds }: { count: number; seconds: number }) {
  return (
    <div className="space-y-3 rounded-lg border border-dashed border-line-strong bg-card p-4" data-testid="ai-waiting">
      <p role="status" className="text-sm font-medium">
        AI układa {count} {plural(count, "propozycję", "propozycje", "propozycji")}…{" "}
        <span className="font-normal text-muted tabular-nums">{seconds} s</span>
      </p>
      {Array.from({ length: Math.min(count, 3) }, (_, i) => (
        <div key={i} className="space-y-2 rounded-md border border-border p-3" aria-hidden>
          <span className="skeleton-line w-1/3" />
          <span className="skeleton-line w-11/12" />
          <span className="skeleton-line w-3/4" />
        </div>
      ))}
    </div>
  );
}

function Inbox({
  exam,
  profile,
  up,
  pending,
  material,
}: {
  exam: Exam;
  profile: TeacherProfile;
  up: Up;
  pending: ops.Item[];
  material: MaterialIndex | null;
}) {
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
        profile: profileForMaterial(profile, exam),
        rejected: [{ draft: item.draft, reason: reason || undefined }],
        existing: ops.keptItems(exam).map((p) => p.draft),
        ...(exam.material?.trim() ? { material: exam.material.trim() } : {}),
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
      {pending.length > 0 && (
        <p className="text-sm font-medium" data-testid="inbox-summary">
          Czeka na Twoją decyzję: {pending.length}
        </p>
      )}
      {pending.map((p) => (
        <InboxCard
          key={p.id}
          item={p}
          onAccept={() => up((e) => ops.accept(e, p.id))}
          onSaveEdit={(d) => up((e) => ops.saveEdit(e, p.id, d))}
          onReject={(reason) => rejectAndReplace(p, reason)}
          material={material}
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

function ExportPanel({ exam, profile, up }: { exam: Exam; profile: TeacherProfile; up: Up }) {
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState("");
  const s = ops.summary(exam);
  const withGrades = exam.gradesInKey !== false;
  const preview = buildSheet(exam, { gradeScale: profile.gradeScale, style: profile.sheetStyle });
  const groups: (Group | undefined)[] = exam.groupB ? ["A", "B"] : [undefined];

  async function run(group: Group | undefined, variant: SheetVariant, format: ExportFormat) {
    setRunning(`${group}-${variant}-${format}`);
    setError("");
    try {
      await downloadExam(exam, variant, format, { group, gradeScale: profile.gradeScale, style: profile.sheetStyle });
    } catch (err) {
      console.error(err);
      setError("Nie udało się utworzyć pliku. Spróbuj jeszcze raz.");
    } finally {
      setRunning(null);
    }
  }

  const button = (group: Group | undefined, variant: SheetVariant, format: ExportFormat, primary: boolean) => {
    const what = variant === "klucz" ? "Klucz odpowiedzi" : variant === "dostosowany" ? "Arkusz dostosowany" : "Arkusz dla ucznia";
    const fmt = format === "pdf" ? "PDF" : "Word";
    // Małe przyciski mówią tylko to, czego nie mówi opis rzędu: „arkusz”/„klucz” albo „PDF”/„Word”.
    const label = primary ? `${what} (${fmt})` : variant === "dostosowany" ? fmt : variant === "klucz" ? "klucz" : "arkusz";
    const full = `${what} (${fmt})`;
    return (
      <button
        className={primary ? "btn-primary" : "btn"}
        // W klasówce z grupami sam „Arkusz dla ucznia” nie mówi, o którą grupę chodzi.
        aria-label={group ? `Grupa ${group}, ${full.charAt(0).toLowerCase()}${full.slice(1)}` : label === full ? undefined : full}
        disabled={s.kept === 0 || running !== null}
        onClick={() => run(group, variant, format)}
      >
        {running === `${group}-${variant}-${format}` ? "Tworzę plik…" : label}
      </button>
    );
  };

  return (
    <div className="space-y-4" data-testid="export-panel">
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <h3 className="font-medium">Pobierz klasówkę</h3>
        <p className="text-sm text-muted">
          {s.kept === 0
            ? "Pobierzesz ją, gdy w „Twojej klasówce” będzie co najmniej jedno zadanie."
            : `W pliku: ${s.kept} ${plural(s.kept, "zadanie", "zadania", "zadań")}, razem ${s.points} pkt.`}
          {s.pending > 0 && ` Propozycje czekające na decyzję (${s.pending}) nie trafią do pliku.`}
        </p>
        {groups.map((group) => (
          <div key={group ?? "one"} className="space-y-2" data-testid={group ? `export-group-${group}` : undefined}>
            {group && <p className="text-sm font-medium">Grupa {group}</p>}
            <div className="flex flex-wrap gap-2">
              {button(group, "uczen", "pdf", true)}
              {button(group, "klucz", "pdf", true)}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>Wersja dostosowana:</span>
              {button(group, "dostosowany", "pdf", false)}
              {button(group, "dostosowany", "docx", false)}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>Do poprawek w Wordzie:</span>
              {button(group, "uczen", "docx", false)}
              {button(group, "klucz", "docx", false)}
            </div>
          </div>
        ))}
        <p className="text-xs text-muted" data-testid="adapted-hint">
          Wersja dostosowana ma te same zadania i ten sam klucz. Ma większe pismo, każde zadanie w ramce z jasnym poleceniem i
          więcej miejsca na pisanie, bez czasu i bez żadnego oznaczenia na kartce. Dla uczniów z dysleksją najlepiej
          wydrukować ją na kremowym papierze.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      <Fold
        title="Więcej opcji"
        hint={`grupy A i B${exam.groupB ? " (są)" : ""} · styl wydruku · skala ocen`}
        open={Boolean(exam.groupB)}
        testId="exam-options"
      >
        <GroupPanel exam={exam} up={up} />

        <div className="border-t border-border pt-3">
          <SheetStylePicker
            label="Styl wydruku arkusza"
            value={preview.style}
            onChange={(id) => up((x) => ({ ...x, sheetStyle: id }))}
            note="Styl zmienia wygląd arkusza dla ucznia: pismo, marginesy i miejsce na odpowiedź. Zadania i klucz zostają te same. Styl na start ustawiasz w profilu."
          />
        </div>

        <div className="space-y-2 border-t border-border pt-3 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={withGrades}
              onChange={(e) => up((x) => ({ ...x, gradesInKey: e.target.checked }))}
            />
            Skala ocen w kluczu odpowiedzi
          </label>
          {withGrades && preview.grades && (
            <>
              <table className="w-full max-w-md text-left" data-testid="grade-preview">
                <thead>
                  <tr className="text-muted">
                    <th className="py-0.5 font-normal">Ocena</th>
                    <th className="py-0.5 font-normal">Próg</th>
                    <th className="py-0.5 text-right font-normal">Punkty</th>
                  </tr>
                </thead>
                <tbody>
                  {gradeLines(preview).map(([label, threshold, points]) => (
                    <tr key={label} className="border-t border-border">
                      <td className="py-0.5">{label}</td>
                      <td className="py-0.5 text-muted">{threshold}</td>
                      <td className="py-0.5 text-right tabular-nums">{points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-muted">
                {gradeNote(preview)} Progi ustawiasz w{" "}
                <Link href="/profil" className="text-accent underline">
                  profilu
                </Link>
                .
              </p>
            </>
          )}
          {withGrades && !preview.grades && <p className="text-muted">Skala pojawi się, gdy klasówka będzie miała punkty.</p>}
        </div>
      </Fold>
    </div>
  );
}
