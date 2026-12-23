"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as ops from "@/lib/presentations/ops";
import type { Presentation } from "@/lib/types";
import { COVER, nextWaiting, type SlideEntry } from "./deck";
import { EmptySlide, KeptSlide } from "./SlideStates";
import { WaitingSlide } from "./WaitingSlide";
import type { Up } from "./useSlideRequests";

interface Props {
  p: Presentation;
  up: Up;
  entries: SlideEntry[];
  current: string;
  failed: Record<string, string>;
  /** Edytor jest na wierzchu. */
  editing: boolean;
  /** Ustawione po decyzji: fokus należy się następnej propozycji. */
  decidedRef: RefObject<boolean>;
  onRequest: (entry: SlideEntry, base: Presentation) => void;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onDownloadStep: () => void;
}

/** Krok 2: tylko bieżący slajd i to, co można z nim zrobić. */
export function SlidesPanel({ p, up, entries, current, failed, editing, decidedRef, onRequest, onSelect, onEdit, onDownloadStep }: Props) {
  const entry = entries.find((e) => e.id === current);
  const waiting = entries.filter((e) => e.state === "waiting").length;
  const allDecided = entries.length > 0 && entries.every((e) => e.state === "kept");
  const next = nextWaiting(entries, current);

  /**
   * Klawiatura nie wraca na początek strony: po decyzji fokus idzie na żółty pasek następnej propozycji,
   * a po zamknięciu edytora bez decyzji na przycisk „Popraw”.
   */
  const head = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const wasEditing = useRef(editing);
  useEffect(() => {
    const closed = wasEditing.current && !editing;
    wasEditing.current = editing;
    if (editing || (!closed && !decidedRef.current)) return;
    const opener = decidedRef.current ? null : root.current?.querySelector<HTMLElement>(".btn-edit, [data-opens-studio]");
    decidedRef.current = false;
    // Na telefonie przy blacie panel jest schowany, więc fokus zostaje przy slajdzie.
    const hidden = !root.current?.offsetParent;
    const target = hidden ? document.querySelector<HTMLElement>('[data-testid="slide-stage"]') : (opener ?? head.current ?? root.current);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  });
  /** Przycisk, który właśnie znika, oddaje fokus temu, co pojawia się na jego miejscu. */
  const move = (change: () => void) => {
    decidedRef.current = true;
    change();
  };
  const afterDecision = () => move(() => onSelect(next?.id ?? current));

  return (
    <div ref={root} className="space-y-4 outline-none" data-testid="slide-card" tabIndex={-1}>
      {current === COVER || !entry ? (
        <div className="space-y-2">
          <h2 className="text-xl">Slajd 1. Tytułowy</h2>
          <p>Powstaje sam z tytułu, przedmiotu i klasy.</p>
        </div>
      ) : entry.state === "waiting" && entry.slide ? (
        <WaitingSlide
          key={entry.slide.id}
          entry={entry}
          slide={entry.slide}
          context={`${p.topic}\n${p.context}`}
          progress={waiting > 1 ? `czeka jeszcze ${waiting - 1}` : "ostatni, który czeka"}
          headRef={head}
          onAccept={() => {
            up((x) => ops.acceptSlide(x, entry.slide!.id));
            afterDecision();
          }}
          onEdit={() => onEdit(entry.id)}
          onReject={(reason) => {
            const base = ops.rejectSlide(p, entry.slide!.id, reason);
            up((x) => ops.rejectSlide(x, entry.slide!.id, reason));
            onRequest(entry, base);
            afterDecision();
          }}
        />
      ) : entry.state === "kept" && entry.slide ? (
        <KeptSlide
          key={entry.slide.id}
          entry={entry}
          slide={entry.slide}
          context={`${p.topic}\n${p.context}`}
          onEdit={() => onEdit(entry.id)}
          onUndo={() => move(() => up((x) => ops.undoSlideDecision(x, entry.slide!.id)))}
          onRevertToAi={() => move(() => up((x) => ops.revertSlideToAi(x, entry.slide!.id)))}
        />
      ) : (
        <EmptySlide
          entry={entry}
          rejected={ops.rejectedSlides(p, entry.id).length}
          error={failed[entry.id]}
          onRequest={() => move(() => onRequest(entry, p))}
        />
      )}

      {allDecided ? (
        <button type="button" className="btn-go w-full" onClick={onDownloadStep}>
          Dalej: pobranie →
        </button>
      ) : (
        entry?.state !== "waiting" &&
        next && (
          <button type="button" className="btn w-full" onClick={() => move(() => onSelect(next.id))}>
            Przejdź do slajdu, który czeka
          </button>
        )
      )}
    </div>
  );
}
