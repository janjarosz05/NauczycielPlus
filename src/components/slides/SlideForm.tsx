"use client";

import { useState } from "react";
import { convertBody, missingFor, readSlide, writeSlide, type SlideBody } from "@/lib/presentations/layouts";
import type { SlideDraft, SlideLayout } from "@/lib/types";
import { LayoutPicker } from "./LayoutPicker";
import { SlideFields } from "./SlideFields";
import { SlidePreview } from "./SlidePreview";

interface Props {
  initial: SlideDraft;
  saveLabel: string;
  onSave: (draft: SlideDraft) => void;
  onCancel: () => void;
}

/** Edycja slajdu: tytuł, układ, treść w polach tego układu i notatki dla nauczyciela, z podglądem na żywo. */
export function SlideForm({ initial, saveLabel, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState<SlideBody>(() => readSlide(initial));
  /** Treść wpisana w innych układach. Powrót do układu oddaje ją bez zmian, więc można śmiało próbować. */
  const [others, setOthers] = useState<Partial<Record<SlideLayout, SlideBody>>>({});
  const [notes, setNotes] = useState(initial.notes);
  const [tried, setTried] = useState(false);
  const missing = missingFor(body);
  const bullets = writeSlide(body);
  const layout = body.layout === "punkty" ? undefined : body.layout;

  function changeLayout(to: SlideLayout) {
    if (to === body.layout) return;
    setOthers({ ...others, [body.layout]: body });
    setBody(others[to] ?? convertBody(body, to));
    setTried(false);
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form
        className="min-w-0 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (missing) {
            setTried(true);
            return;
          }
          onSave({ ...initial, title: title.trim(), bullets, layout, notes: notes.trim() });
        }}
      >
        <label className="block text-sm">
          Tytuł slajdu
          <input className="input" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <LayoutPicker value={body.layout} onChange={changeLayout} />
        <SlideFields body={body} onChange={setBody} />
        <label className="block text-sm">
          Notatki dla Ciebie (nie widać ich na slajdzie)
          <textarea className="input min-h-16" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {tried && missing && (
          <p role="alert" className="text-sm text-red-600">
            {missing}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            {saveLabel}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Anuluj
          </button>
        </div>
      </form>
      <div className="min-w-0 space-y-1">
        <p className="text-xs text-muted">Podgląd</p>
        <SlidePreview title={title} bullets={bullets} layout={layout} />
        {missing && !tried && <p className="text-xs text-muted">Podgląd na razie jako punkty. {missing}</p>}
      </div>
    </div>
  );
}
