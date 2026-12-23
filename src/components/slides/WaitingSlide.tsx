"use client";

import type { Ref } from "react";
import { Move } from "@/components/bench/Move";
import { useTheme } from "@/components/looks/ThemeContext";
import { TruthBox } from "@/components/TruthBox";
import { countChecks } from "@/lib/animation/truth";
import { checkSlide } from "@/lib/presentations/check";
import { sameDraft } from "@/lib/presentations/ops";
import type { SlideProposal } from "@/lib/types";
import type { SlideEntry } from "./deck";
import { PhonePreview } from "./PhonePreview";

interface Props {
  entry: SlideEntry;
  slide: SlideProposal;
  /** Temat i kontekst z ustawień: tam nauczyciel mógł wkleić cytat ze źródła. */
  context: string;
  progress: string;
  headRef: Ref<HTMLElement>;
  onAccept: () => void;
  onEdit: () => void;
  onReject: (reason: string) => void;
}

/** Propozycja AI, która czeka: co sprawdzić i trzy równe decyzje. */
export function WaitingSlide({ entry, slide, context, progress, headRef, onAccept, onEdit, onReject }: Props) {
  const theme = useTheme();
  const { draft } = slide;
  const checks = checkSlide(draft, theme, context);
  return (
    <Move
      progress={progress}
      headRef={headRef}
      problems={countChecks(checks).problem > 0}
      another="inny"
      onAccept={onAccept}
      onEdit={onEdit}
      onReject={onReject}
    >
      <PhonePreview draft={draft} />
      <div>
        <p className="move-question">
          Slajd {entry.no}. {draft.title}
        </p>
        {/* Poprawiony w edytorze, ale jeszcze bez decyzji. */}
        {!sameDraft(draft, slide.original) && <p className="badge-wait mt-1">Czeka na Twoją decyzję (z Twoimi zmianami)</p>}
      </div>
      <TruthBox checks={checks} />
      {draft.notes && (
        <p>
          <span className="text-muted">Notatki dla Ciebie:</span> {draft.notes}
        </p>
      )}
      {draft.rationale && (
        <details>
          <summary className="cursor-pointer py-2.5 font-semibold">Dlaczego AI to proponuje?</summary>
          <p className="mt-1">{draft.rationale}</p>
        </details>
      )}
    </Move>
  );
}
