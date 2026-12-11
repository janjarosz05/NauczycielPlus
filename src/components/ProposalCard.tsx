"use client";

import { useState } from "react";
import { TASK_TYPE_LABELS, type Proposal, type TaskDraft } from "@/lib/types";

const BADGE: Record<Proposal<TaskDraft>["decision"], { label: string; cls: string }> = {
  pending: { label: "Czeka na Twoją decyzję", cls: "text-amber-600" },
  accepted: { label: "Zaakceptowane", cls: "text-accent" },
  edited: { label: "Poprawione przez Ciebie", cls: "text-accent" },
  rejected: { label: "Odrzucone", cls: "text-muted" },
};

interface Props {
  proposal: Proposal<TaskDraft>;
  index: number;
  onAccept: () => void;
  onEdit: (draft: TaskDraft) => void;
  onReject: (reason: string) => void;
  onUndo: () => void;
}

export function ProposalCard({ proposal, index, onAccept, onEdit, onReject, onUndo }: Props) {
  const [mode, setMode] = useState<"view" | "edit" | "reject">("view");
  const [edit, setEdit] = useState(proposal.draft);
  const [reason, setReason] = useState("");
  const { draft, decision } = proposal;
  const badge = BADGE[decision];

  if (decision === "rejected") {
    return (
      <div className="rounded-lg border border-dashed border-border px-4 py-2 text-sm text-muted">
        <span className="line-through">{draft.content}</span>
        {proposal.rejectionReason && <span> · powód: {proposal.rejectionReason}</span>}
        <button className="ml-2 underline" onClick={onUndo}>cofnij</button>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted">
          Propozycja {index} · {TASK_TYPE_LABELS[draft.type]} · {draft.points} pkt
        </span>
        <span className={badge.cls}>{badge.label}</span>
      </div>

      {mode === "edit" ? (
        <div className="space-y-2">
          <textarea className="input min-h-20" value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
          {edit.options?.map((o, i) => (
            <input
              key={i}
              className="input"
              value={o}
              onChange={(e) => setEdit({ ...edit, options: edit.options!.map((x, j) => (j === i ? e.target.value : x)) })}
            />
          ))}
          <label className="block text-sm">
            Odpowiedź / klucz
            <input className="input" value={edit.answer} onChange={(e) => setEdit({ ...edit, answer: e.target.value })} />
          </label>
          <label className="block text-sm">
            Punkty
            <input
              type="number"
              min={0}
              className="input max-w-24"
              value={edit.points}
              onChange={(e) => setEdit({ ...edit, points: Number(e.target.value) })}
            />
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={() => { onEdit(edit); setMode("view"); }}>Zapisz moją wersję</button>
            <button className="btn" onClick={() => { setEdit(draft); setMode("view"); }}>Anuluj</button>
          </div>
        </div>
      ) : (
        <>
          <p>{draft.content}</p>
          {draft.options && (
            <ol className="list-[upper-alpha] space-y-0.5 pl-6 text-sm">
              {draft.options.map((o, i) => <li key={i}>{o}</li>)}
            </ol>
          )}
          <p className="text-sm"><span className="text-muted">Klucz:</span> {draft.answer}</p>
          <details className="text-sm text-muted">
            <summary className="cursor-pointer">Dlaczego AI to proponuje?</summary>
            <p className="mt-1">{draft.rationale}</p>
          </details>
        </>
      )}

      {mode === "reject" && (
        <div className="space-y-2">
          <input
            className="input"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Dlaczego odrzucasz? (opcjonalnie, AI weźmie to pod uwagę)"
          />
          <div className="flex gap-2">
            <button className="btn-primary" onClick={() => { onReject(reason.trim()); setMode("view"); }}>Odrzuć i poproś o inne</button>
            <button className="btn" onClick={() => setMode("view")}>Anuluj</button>
          </div>
        </div>
      )}

      {mode === "view" && (
        <div className="flex flex-wrap gap-2">
          {decision === "pending" ? (
            <>
              <button className="btn" onClick={onAccept}>✓ Akceptuj</button>
              <button className="btn" onClick={() => { setEdit(draft); setMode("edit"); }}>✎ Edytuj</button>
              <button className="btn" onClick={() => setMode("reject")}>✗ Odrzuć</button>
            </>
          ) : (
            <>
              <button className="btn" onClick={() => { setEdit(draft); setMode("edit"); }}>✎ Popraw</button>
              <button className="btn" onClick={onUndo}>Cofnij decyzję</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
