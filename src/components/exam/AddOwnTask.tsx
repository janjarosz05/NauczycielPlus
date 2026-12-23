"use client";

import { useFormFocus } from "@/components/bench/useFormFocus";
import { TaskForm } from "@/components/tasks/TaskForm";
import type { TaskDraft, TeacherProfile } from "@/lib/types";

interface Props {
  profile: TeacherProfile;
  open: boolean;
  onOpen: (open: boolean) => void;
  onAdd: (d: TaskDraft) => void;
}

/** Własne zadanie nauczyciela: od razu trafia na kartkę, bo decyzja już zapadła. */
export function AddOwnTask({ profile, open, onOpen, onAdd }: Props) {
  const { form, opener } = useFormFocus(open);
  if (!open) {
    return (
      <button ref={opener} type="button" className="btn w-full" onClick={() => onOpen(true)}>
        + Dodaj własne zadanie
      </button>
    );
  }
  const blank: TaskDraft = { type: profile.taskTypes[0] ?? "otwarte", content: "", answer: "", points: 1, rationale: "" };
  return (
    <div ref={form} className="rounded-xl border-2 border-accent p-4">
      <h3 className="mb-3">Własne zadanie</h3>
      <TaskForm
        initial={blank}
        allowTypeChange
        saveLabel="Dodaj do klasówki"
        onSave={(d) => {
          onAdd(d);
          onOpen(false);
        }}
        onCancel={() => onOpen(false)}
      />
    </div>
  );
}
