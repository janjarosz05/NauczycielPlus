"use client";

import { useState } from "react";
import type { SlideDraft } from "@/lib/types";
import { SlidePreview } from "./SlidePreview";

interface Props {
  initial: SlideDraft;
  saveLabel: string;
  onSave: (draft: SlideDraft) => void;
  onCancel: () => void;
}

/** Edycja slajdu: tytuł, punkty (jeden w linii) i notatki dla nauczyciela, z podglądem na żywo. */
export function SlideForm({ initial, saveLabel, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(initial.title);
  const [bullets, setBullets] = useState(initial.bullets.join("\n"));
  const [notes, setNotes] = useState(initial.notes);
  const lines = bullets
    .split("\n")
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...initial, title: title.trim(), bullets: lines, notes: notes.trim() });
        }}
      >
        <label className="block text-sm">
          Tytuł slajdu
          <input className="input" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="block text-sm">
          Punkty na slajdzie (każdy w osobnej linii)
          <textarea className="input min-h-28" value={bullets} onChange={(e) => setBullets(e.target.value)} />
        </label>
        <label className="block text-sm">
          Notatki dla Ciebie (nie widać ich na slajdzie)
          <textarea className="input min-h-16" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            {saveLabel}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Anuluj
          </button>
        </div>
      </form>
      <div className="space-y-1">
        <p className="text-xs text-muted">Podgląd</p>
        <SlidePreview title={title} bullets={lines} />
      </div>
    </div>
  );
}
