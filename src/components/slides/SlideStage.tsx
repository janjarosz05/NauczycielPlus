"use client";

import { useEffect, useRef } from "react";
import { Strip } from "@/components/bench/Strip";
import * as ops from "@/lib/presentations/ops";
import type { Presentation } from "@/lib/types";
import { COVER, coverText, type SlideEntry } from "./deck";
import { CoverPreview, SlidePreview } from "./SlidePreview";
import { stripItems } from "./stripItems";

interface Props {
  p: Presentation;
  entries: SlideEntry[];
  current: string;
  /** Fałsz, gdy na wierzchu jest edytor: wtedy strzałki należą do niego. */
  keys: boolean;
  onSelect: (id: string) => void;
  onEdit: (id: string, part?: string) => void;
}

/** Blat w kroku 2: jeden duży slajd, pod nim taśma wszystkich. */
export function SlideStage({ p, entries, current, keys, onSelect, onEdit }: Props) {
  const summary = ops.summary(p);
  const entry = entries.find((e) => e.id === current);
  useArrows([COVER, ...entries.map((e) => e.id)], current, keys ? onSelect : null);

  return (
    <div className="stage-wide">
      <p className="text-center font-semibold" data-testid="slides-summary">
        W prezentacji: {summary.kept} z {summary.outline}
        {summary.pending > 0 && ` · czeka na decyzję: ${summary.pending}`}
      </p>
      <div className="stage-big" data-testid="slide-stage" tabIndex={-1}>
        {!entry ? (
          <CoverPreview {...coverText(p)} />
        ) : entry.slide ? (
          // Skrót dla myszy: kliknięty element od razu jest otwarty do poprawienia. Z klawiatury prowadzi tam „Popraw”.
          <div
            className="slide-open"
            data-tip="Kliknij element, żeby go poprawić"
            onClick={(e) => onEdit(entry.id, (e.target as HTMLElement).closest<HTMLElement>("[data-part]")?.dataset.part)}
          >
            <SlidePreview draft={entry.slide.draft} />
          </div>
        ) : (
          <div className="slide-blank">{entry.state === "busy" ? "AI przygotowuje slajd…" : "Ten slajd jest jeszcze pusty"}</div>
        )}
      </div>
      <Strip label="Slajdy" one="Slajd" items={stripItems(p, entries)} current={current} onSelect={onSelect} />
    </div>
  );
}

/** Strzałki w lewo i w prawo przechodzą między slajdami, gdy nikt akurat nie pisze. */
function useArrows(ids: string[], current: string, onSelect: ((id: string) => void) | null) {
  const move = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    move.current = (e) => {
      const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (!step || !onSelect || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable], dialog")) return;
      const next = ids[ids.indexOf(current) + step];
      if (next) onSelect(next);
    };
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => move.current(e);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);
}
