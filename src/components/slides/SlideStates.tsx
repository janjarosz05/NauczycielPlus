"use client";

import { AiError } from "@/components/AiError";
import { useTheme } from "@/components/looks/ThemeContext";
import { TruthBox } from "@/components/TruthBox";
import { checkSlide } from "@/lib/presentations/check";
import type { SlideProposal } from "@/lib/types";
import type { SlideEntry } from "./deck";
import { PhonePreview } from "./PhonePreview";
import { SlidePreview } from "./SlidePreview";

interface KeptProps {
  entry: SlideEntry;
  slide: SlideProposal;
  context: string;
  onEdit: () => void;
  onUndo: () => void;
  onRevertToAi: () => void;
}

/** Slajd, o którym nauczyciel już zdecydował: można go poprawić albo decyzję cofnąć. */
export function KeptSlide({ entry, slide, context, onEdit, onUndo, onRevertToAi }: KeptProps) {
  const theme = useTheme();
  const { draft } = slide;
  return (
    <div className="space-y-3">
      <PhonePreview draft={draft} />
      <h2 className="text-xl">
        Slajd {entry.no}. {draft.title}
      </h2>
      <p className="badge-kept">{slide.decision === "edited" ? "W prezentacji (poprawiony przez Ciebie)" : "W prezentacji (z AI, zaakceptowany)"}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" data-opens-studio onClick={onEdit}>
          ✎ Popraw
        </button>
        <button type="button" className="btn" onClick={onUndo}>
          Cofnij decyzję
        </button>
      </div>
      <TruthBox checks={checkSlide(draft, theme, context)} />
      {draft.notes && (
        <p>
          <span className="text-muted">Notatki dla Ciebie:</span> {draft.notes}
        </p>
      )}
      {slide.decision === "edited" && (
        <details className="rounded-xl bg-background px-3 py-0.5">
          <summary className="cursor-pointer py-2.5 font-semibold">Pokaż wersję zaproponowaną przez AI</summary>
          <div className="space-y-2 pb-2.5">
            <SlidePreview draft={slide.original} muted />
            <button type="button" className="btn" onClick={onRevertToAi}>
              Wróć do wersji AI
            </button>
          </div>
        </details>
      )}
    </div>
  );
}

/** Punkt konspektu bez slajdu: AI właśnie pisze, prośba się nie udała albo można o nią poprosić. */
export function EmptySlide({ entry, rejected, error, onRequest }: { entry: SlideEntry; rejected: number; error?: string; onRequest: () => void }) {
  return (
    <div className="space-y-3">
      <h2 className="text-xl">
        Slajd {entry.no}. {entry.item.title}
      </h2>
      {entry.state === "busy" ? (
        <div className="space-y-3" role="status">
          <p>AI przygotowuje propozycję slajdu…</p>
          <span className="skeleton-line w-4/5" />
          <span className="skeleton-line w-3/5" />
        </div>
      ) : (
        <>
          <p className="text-muted">Ten punkt nie ma jeszcze slajdu{rejected > 0 ? ` (odrzucone propozycje: ${rejected})` : ""}.</p>
          {error ? (
            <AiError message={error} onRetry={onRequest} />
          ) : (
            <button type="button" className="btn-primary" onClick={onRequest}>
              Poproś AI o propozycję slajdu
            </button>
          )}
        </>
      )}
    </div>
  );
}
