"use client";

import { useState } from "react";
import { TaskForm } from "@/components/tasks/TaskForm";
import type { TaskDraft, TeacherProfile } from "@/lib/types";

/** Własne zadanie nauczyciela: od razu trafia do klasówki, bo decyzja już zapadła. */
export function AddOwnTask({ profile, onAdd }: { profile: TeacherProfile; onAdd: (d: TaskDraft) => void }) {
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
