"use client";

import { useState } from "react";
import { AiError } from "@/components/AiError";
import { useTheme } from "@/components/looks/ThemeContext";
import { TruthBox } from "@/components/TruthBox";
import { countChecks } from "@/lib/animation/truth";
import { checkSlide } from "@/lib/presentations/check";
import { sameDraft } from "@/lib/presentations/ops";
import type { OutlineItem, SlideProposal } from "@/lib/types";
import { SlidePreview } from "./SlidePreview";

const BADGE = {
  pending: { label: "Czeka na Twoją decyzję", cls: "badge-wait" },
  accepted: { label: "W prezentacji (z AI, zaakceptowany)", cls: "badge-kept" },
  edited: { label: "W prezentacji (poprawiony przez Ciebie)", cls: "badge-kept" },
  rejected: { label: "Odrzucony", cls: "text-muted" },
} as const;

interface Props {
  no: number;
  item: OutlineItem;
  slide?: SlideProposal;
  rejectedCount: number;
  /** Kontekst z ustawień prezentacji: tam nauczyciel mógł wkleić cytat ze źródła. */
  context: string;
  generating: boolean;
  /** Komunikat, gdy ostatnia prośba do AI o ten slajd się nie udała. */
  error?: string;
  onRequest: () => void;
  onAccept: () => void;
  /** Otwiera edytor. `part`: element kliknięty w podglądzie. */
  onEdit: (part?: string) => void;
  onReject: (reason: string) => void;
  onUndo: () => void;
  onRevertToAi: () => void;
}

/** Jeden slajd (dla jednego punktu konspektu) i decyzje nauczyciela. */
export function SlideCard(props: Props) {
  const { no, item, slide, rejectedCount, context, generating, error } = props;
  const theme = useTheme();
  const [mode, setMode] = useState<"view" | "reject">("view");
  const [reason, setReason] = useState("");

  /** Poprawiony w edytorze, ale jeszcze bez decyzji. */
  const touched = slide?.decision === "pending" && !sameDraft(slide.draft, slide.original);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span>
        <strong className="text-sm">Slajd {no}.</strong>{" "}
        <span className="text-muted">Punkt konspektu: {item.title}</span>
      </span>
      {slide && !generating && (
        <span className={BADGE[slide.decision].cls}>
          {BADGE[slide.decision].label}
          {touched && " (z Twoimi zmianami)"}
        </span>
      )}
    </div>
  );

  if (generating) {
    return (
      <div className="space-y-2 rounded-lg border border-border bg-card p-4" data-testid="slide-card">
        {header}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex aspect-video w-full items-center justify-center rounded-md border border-dashed border-border text-sm text-muted">
            AI przygotowuje propozycję slajdu…
          </div>
        </div>
      </div>
    );
  }

  if (!slide) {
    return (
      <div className="space-y-2 rounded-lg border border-dashed border-border bg-card p-4" data-testid="slide-card">
        {header}
        <p className="text-sm text-muted">
          Ten punkt nie ma jeszcze slajdu{rejectedCount > 0 ? ` (odrzucone propozycje: ${rejectedCount})` : ""}.
        </p>
        {error ? (
          <AiError message={error} onRetry={props.onRequest} />
        ) : (
          <button className="btn" onClick={props.onRequest}>
            Poproś AI o propozycję slajdu
          </button>
        )}
      </div>
    );
  }

  const { draft } = slide;
  const kept = slide.decision === "accepted" || slide.decision === "edited";
  const checks = checkSlide(draft, theme, context);

  return (
    <div
      className={`${kept ? "kept" : slide.decision === "pending" ? "proposal" : ""} space-y-3 rounded-lg border border-border bg-card p-4`}
      data-testid="slide-card"
    >
      {header}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Skrót dla myszy: kliknięty element od razu jest otwarty do poprawienia. Z klawiatury prowadzi tam przycisk. */}
          <div
            className="slide-open"
            title="Kliknij element, żeby go poprawić"
            onClick={(e) => props.onEdit((e.target as HTMLElement).closest<HTMLElement>("[data-part]")?.dataset.part)}
          >
            <SlidePreview draft={draft} />
          </div>
          <div className="min-w-0 space-y-3 text-sm">
            <TruthBox checks={checks} />
            {draft.notes && (
              <p>
                <span className="text-muted">Notatki dla Ciebie:</span> {draft.notes}
              </p>
            )}
            {!kept && draft.rationale && (
              <details className="text-muted">
                <summary className="cursor-pointer">Dlaczego AI to proponuje?</summary>
                <p className="mt-1">{draft.rationale}</p>
              </details>
            )}
            {slide.decision === "edited" && (
              <details className="rounded-md bg-background p-2">
                <summary className="cursor-pointer text-muted">Pokaż wersję zaproponowaną przez AI</summary>
                <div className="mt-2 space-y-2">
                  <SlidePreview draft={slide.original} muted />
                  <button className="btn" onClick={props.onRevertToAi}>
                    Wróć do wersji AI
                  </button>
                </div>
              </details>
            )}

            {mode === "reject" && (
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  props.onReject(reason.trim());
                  setMode("view");
                  setReason("");
                }}
              >
                <input
                  className="input"
                  autoFocus
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Dlaczego odrzucasz? (opcjonalnie, AI weźmie to pod uwagę)"
                />
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary">
                    Odrzuć i poproś o inny
                  </button>
                  <button type="button" className="btn" onClick={() => setMode("view")}>
                    Anuluj
                  </button>
                </div>
              </form>
            )}

            {mode === "view" && (
              <div className="decide">
                {kept ? (
                  <>
                    <button className="btn btn-edit" onClick={() => props.onEdit()}>
                      ✎ Popraw
                    </button>
                    <button className="btn" onClick={props.onUndo}>
                      Cofnij decyzję
                    </button>
                  </>
                ) : (
                  <>
                    <button className="btn btn-accept" onClick={props.onAccept}>
                      {countChecks(checks).problem > 0 ? "✓ Akceptuj mimo uwag" : "✓ Akceptuj"}
                    </button>
                    <button className="btn btn-edit" onClick={() => props.onEdit()}>
                      ✎ Edytuj
                    </button>
                    <button className="btn btn-reject" onClick={() => setMode("reject")}>
                      ✗ Odrzuć
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
    </div>
  );
}
