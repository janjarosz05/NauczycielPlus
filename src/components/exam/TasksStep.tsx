"use client";

import { useEffect, useRef } from "react";
import { focusOn } from "@/components/bench/focus";
import { useKeepFocus } from "@/components/bench/useKeepFocus";
import { AiError } from "@/components/AiError";
import { ExamItemCard } from "@/components/tasks/ExamItemCard";
import { InboxCard } from "@/components/tasks/InboxCard";
import { excerpt, type MaterialIndex } from "@/lib/exams/material";
import * as ops from "@/lib/exams/ops";
import { newId } from "@/lib/exams/store";
import { plPoints, plural } from "@/lib/pl";
import type { Exam, TeacherProfile } from "@/lib/types";
import { AddOwnTask } from "./AddOwnTask";
import { CoveragePanel } from "./CoveragePanel";
import type { Desk } from "./useDesk";
import type { Gen, Up } from "./useGenerator";
import { useReplacements } from "./useReplacements";

interface Props {
  exam: Exam;
  profile: TeacherProfile;
  up: Up;
  gen: Gen;
  material: MaterialIndex | null;
  desk: Desk;
  onTopicStep: () => void;
  onPrintStep: () => void;
}

/** Krok 2: propozycje AI, jedna otwarta naraz, a pod nimi zadania, które już są na kartce. */
export function TasksStep({ exam, profile, up, gen, material, desk, onTopicStep, onPrintStep }: Props) {
  const kept = ops.keptItems(exam);
  const pending = ops.pendingItems(exam);
  const rejected = ops.rejectedItems(exam);
  const s = ops.summary(exam);
  const replacements = useReplacements(exam, profile, up);

  /** Po decyzji fokus idzie na żółty pasek następnej propozycji, a po ostatniej na to, co można zrobić dalej. */
  const head = useRef<HTMLElement>(null);
  const allDone = useRef<HTMLDivElement>(null);
  const proposals = useRef<HTMLHeadingElement>(null);
  const decided = useRef(false);
  useEffect(() => {
    if (!decided.current) return;
    decided.current = false;
    focusOn(head.current ?? allDone.current ?? proposals.current);
  });

  /** Zadanie zdjęte przed chwilą z kartki: wraca jednym kliknięciem na to samo miejsce. */
  const taken = exam.items.find((p) => p.id === desk.taken && !ops.isKept(p));
  const undo = useRef<HTMLButtonElement>(null);
  const takenId = taken?.id;
  useEffect(() => {
    if (takenId) focusOn(undo.current);
  }, [takenId]);
  // Każdy inny przycisk, który znika po kliknięciu („Cofnij”, „Przywróć”), oddaje fokus nagłówkowi listy zadań.
  const { ref: root, onFocus } = useKeepFocus<HTMLDivElement>("#exam-heading");
  const decide = (item: ops.Item, change: (e: Exam) => Exam, fresh: string | null) => {
    decided.current = true;
    const at = pending.findIndex((p) => p.id === item.id);
    desk.settle((pending[at + 1] ?? pending[at - 1])?.id ?? null, fresh);
    up(change);
  };

  return (
    <div ref={root} onFocus={onFocus} className="space-y-7">
      <section className="space-y-3" aria-labelledby="proposals-heading">
        <h2
          ref={proposals}
          id="proposals-heading"
          className={pending.length > 0 || gen.busy ? "text-lg outline-none" : "sr-only"}
          tabIndex={-1}
        >
          <span data-testid="inbox-summary">{pending.length > 0 ? `Czeka na Twoją decyzję: ${pending.length}` : "Propozycje AI"}</span>
        </h2>
        {gen.busy && <Waiting count={gen.asked} seconds={gen.seconds} />}
        {gen.error && <AiError message={gen.error} onRetry={gen.retry} disabled={gen.busy} />}
        {(pending.length > 0 || replacements.waiting.length > 0) && (
          <div className="space-y-2">
            {exam.items.map((p) =>
              replacements.waiting.includes(p.id) ? (
                <p key={`${p.id}-inne`} role="status" className="row border-dashed text-muted" data-testid="replacement-waiting">
                  AI układa inne zadanie na to miejsce…
                </p>
              ) : p.decision !== "pending" ? null : (
                <InboxCard
                  key={p.id}
                  replacement={replacements.arrived.includes(p.id)}
                  item={p}
                  open={p.id === desk.proposal}
                  progress={pending.length > 1 ? `czeka jeszcze ${pending.length - 1}` : "ostatnia, która czeka"}
                  headRef={p.id === desk.proposal ? head : undefined}
                  onOpen={() => desk.openProposal(p.id)}
                  onAccept={() => decide(p, (e) => ops.placeLast(ops.accept(e, p.id), p.id), p.id)}
                  onSaveEdit={(d) => decide(p, (e) => ops.placeLast(ops.saveEdit(e, p.id, d), p.id), p.id)}
                  onReject={(reason, another) => {
                    decide(p, (e) => ops.reject(e, p.id, reason), null);
                    if (another) void replacements.request(p, reason);
                  }}
                  material={material}
                />
              ),
            )}
          </div>
        )}
        {replacements.failed.map((f) => (
          <AiError
            key={f.item.id}
            message={`Nie udało się ułożyć innego zadania za odrzucone. ${f.message}`}
            onRetry={() => replacements.request(f.item, f.reason)}
          />
        ))}
        {!gen.busy && pending.length === 0 && replacements.waiting.length === 0 && (
          <div ref={allDone} data-testid="inbox-empty" className="outline-none" tabIndex={-1}>
            {kept.length > 0 ? (
              <div className="space-y-3">
                <p className="text-[1.1rem]">
                  {gen.hasItems ? "Wszystkie propozycje mają Twoją decyzję." : "Zadania są na kartce."} Możesz drukować albo dołożyć następne.
                </p>
                <button type="button" className="btn-go w-full" onClick={onPrintStep}>
                  Dalej: wydruk →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[1.1rem]">
                  {gen.hasItems ? "Żadna propozycja nie została na kartce." : "Tu pojawią się propozycje AI."} Poproś o zadania albo napisz własne.
                </p>
                <button type="button" className="btn-go w-full" onClick={onTopicStep}>
                  Podaj temat dla AI
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="exam-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="exam-heading" className="text-lg outline-none" tabIndex={-1}>
            Na kartce
          </h2>
          <p className="text-muted" data-testid="exam-summary">
            Zadania: {s.kept} · Razem: {plPoints(s.points)} pkt
          </p>
        </div>
        {taken && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background py-1.5 pr-1.5 pl-3.5">
            <span>{ops.isOwn(taken) ? "Zdjęte z kartki." : "Zdjęte z kartki, czeka znów na Twoją decyzję."}</span>
            <button
              ref={undo}
              type="button"
              className="btn"
              onClick={() => up((e) => (ops.isOwn(taken) ? ops.restore(e, taken.id) : ops.accept(e, taken.id)))}
            >
              Cofnij
            </button>
          </div>
        )}
        {kept.length > 0 && (
          <ul className="space-y-2">
            {kept.map((p, i) => (
              <ExamItemCard
                key={p.id}
                item={p}
                no={i + 1}
                isFirst={i === 0}
                isLast={i === kept.length - 1}
                open={p.id === desk.task}
                editing={p.id === desk.task && desk.editing}
                onToggle={() => desk.toggleTask(p.id)}
                onEditing={(on) => desk.edit(on ? p.id : null)}
                onMove={(dir) => up((e) => ops.move(e, p.id, dir))}
                onSaveEdit={(d) => up((e) => ops.saveEdit(e, p.id, d))}
                onTakeOut={() => {
                  up((e) => ops.takeOut(e, p.id));
                  desk.takeOut(p.id);
                }}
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
          </ul>
        )}
        <AddOwnTask
          open={desk.adding}
          onOpen={desk.setAdding}
          profile={profile}
          onAdd={(d) => {
            const own = ops.newOwnTask(newId(), d);
            desk.settle(desk.proposal, own.id);
            up((e) => ops.append(e, [own]));
          }}
        />
        {gen.hasItems && !desk.adding && (
          <button type="button" className="btn w-full" disabled={gen.busy || !gen.ready} onClick={() => void gen.generate()}>
            {gen.busy ? "AI przygotowuje propozycje…" : `Poproś AI o więcej (${gen.count} ${plural(gen.count, "zadanie", "zadania", "zadań")})`}
          </button>
        )}
      </section>

      {material && kept.length > 0 && <CoveragePanel exam={exam} material={material} gen={gen} />}
      <SetAside title="Odrzucone propozycje" items={rejected.filter((p) => !ops.isOwn(p))} up={up} />
      <SetAside title="Zdjęte własne zadania" items={rejected.filter(ops.isOwn)} up={up} />
    </div>
  );
}

/** Miejsce na propozycje, zanim przyjdą: widać, że AI pracuje i od ilu sekund. */
function Waiting({ count, seconds }: { count: number; seconds: number }) {
  return (
    <div className="empty space-y-3" data-testid="ai-waiting">
      <p role="status" className="font-semibold text-foreground">
        AI układa {count} {plural(count, "propozycję", "propozycje", "propozycji")}…{" "}
        <span className="font-normal text-muted tabular-nums">{seconds} s</span>
      </p>
      {Array.from({ length: Math.min(count, 3) }, (_, i) => (
        <div key={i} className="space-y-2" aria-hidden>
          <span className="skeleton-line w-11/12" />
          <span className="skeleton-line w-3/5" />
        </div>
      ))}
    </div>
  );
}

/** Zadania odłożone na bok: odrzucone propozycje albo zdjęte własne zadania. Każde można przywrócić. */
function SetAside({ title, items, up }: { title: string; items: ops.Item[]; up: Up }) {
  if (items.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer font-semibold text-muted">
        {title} ({items.length})
      </summary>
      <ul className="mt-2 space-y-3">
        {items.map((p) => (
          <li key={p.id} className="flex items-start gap-3 text-muted">
            <span className="min-w-0 flex-1">
              {excerpt(p.draft.content, 120)}
              {p.rejectionReason && <span className="block text-sm">Powód: {p.rejectionReason}</span>}
            </span>
            <button type="button" className="btn" aria-label={`Przywróć: ${excerpt(p.draft.content, 60)}`} onClick={() => up((e) => ops.restore(e, p.id))}>
              Przywróć
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
