"use client";

import { useState } from "react";
import { ProposalCard } from "@/components/ProposalCard";
import { getProvider } from "@/lib/ai";
import { useProfile } from "@/lib/profile";
import { TASK_TYPE_LABELS, type Proposal, type TaskDraft, type TaskType } from "@/lib/types";

const newId = () => Math.random().toString(36).slice(2, 10);
const toProposal = (draft: TaskDraft): Proposal<TaskDraft> => ({ id: newId(), draft, original: draft, decision: "pending" });

export default function KlasowkiPage() {
  const [profile] = useProfile();
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(5);
  const [types, setTypes] = useState<TaskType[] | null>(null);
  const [proposals, setProposals] = useState<Proposal<TaskDraft>[]>([]);
  const [loading, setLoading] = useState(false);
  const activeTypes = types ?? profile.taskTypes;
  const ai = getProvider();

  const patch = (id: string, change: Partial<Proposal<TaskDraft>>) =>
    setProposals((ps) => ps.map((p) => (p.id === id ? { ...p, ...change } : p)));

  async function generate() {
    setLoading(true);
    const drafts = await ai.proposeTasks({ topic, count, types: activeTypes, profile });
    setProposals(drafts.map(toProposal));
    setLoading(false);
  }

  async function reject(p: Proposal<TaskDraft>, reason: string) {
    patch(p.id, { decision: "rejected", rejectionReason: reason || undefined });
    const [replacement] = await ai.proposeTasks({
      topic,
      count: 1,
      types: [p.draft.type],
      profile,
      rejected: [{ draft: p.draft, reason: reason || undefined }],
    });
    setProposals((ps) => {
      const i = ps.findIndex((x) => x.id === p.id);
      return [...ps.slice(0, i + 1), toProposal(replacement), ...ps.slice(i + 1)];
    });
  }

  const kept = proposals.filter((p) => p.decision === "accepted" || p.decision === "edited");
  const pending = proposals.filter((p) => p.decision === "pending").length;
  const points = kept.reduce((s, p) => s + p.draft.points, 0);
  let visibleIndex = 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Klasówki</h1>
        <p className="text-sm text-muted">Wersja próbna. Pełny generator z eksportem powstanie w kroku 2.</p>
      </div>

      <form
        className="space-y-4 rounded-lg border border-border bg-card p-4"
        onSubmit={(e) => { e.preventDefault(); generate(); }}
      >
        <label className="block space-y-1">
          <span className="text-sm font-medium">Temat</span>
          <input className="input" required value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="np. fotosynteza" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Ile propozycji?</span>
          <input type="number" min={1} max={20} className="input max-w-24" value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">Typy zadań (domyślnie z Twojego profilu)</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
              <label key={t} className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={activeTypes.includes(t)}
                  onChange={() => setTypes(activeTypes.includes(t) ? activeTypes.filter((x) => x !== t) : [...activeTypes, t])}
                />
                {TASK_TYPE_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="btn-primary" disabled={loading || !topic.trim()}>
          {loading ? "AI przygotowuje propozycje…" : "Poproś AI o propozycje"}
        </button>
      </form>

      {proposals.length > 0 && (
        <>
          <div className="sticky top-0 z-10 rounded-lg border border-border bg-background/95 px-4 py-2 text-sm backdrop-blur">
            Zadania w klasówce: <strong>{kept.length}</strong> ({points} pkt) · czeka na decyzję: <strong>{pending}</strong>
          </div>
          <div className="space-y-3">
            {proposals.map((p) => (
              <ProposalCard
                key={p.id}
                proposal={p}
                index={p.decision === "rejected" ? 0 : ++visibleIndex}
                onAccept={() => patch(p.id, { decision: "accepted" })}
                onEdit={(draft) => patch(p.id, { draft, decision: "edited" })}
                onReject={(reason) => reject(p, reason)}
                onUndo={() => patch(p.id, { decision: "pending", draft: p.original, rejectionReason: undefined })}
              />
            ))}
          </div>
          {pending === 0 && kept.length > 0 && (
            <div className="rounded-lg border border-accent bg-card p-4 text-sm">
              Wszystkie propozycje mają Twoją decyzję. Eksport do PDF/DOCX z kluczem odpowiedzi dojdzie w kroku 2.
            </div>
          )}
        </>
      )}
    </div>
  );
}
