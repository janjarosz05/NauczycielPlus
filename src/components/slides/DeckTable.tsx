"use client";

import type { Presentation } from "@/lib/types";
import { COVER, coverText, type SlideEntry } from "./deck";
import { CoverPreview, SlidePreview } from "./SlidePreview";

const NOTE = {
  kept: "",
  waiting: "czeka na decyzję, nie trafi do pliku",
  empty: "pusty, nie trafi do pliku",
  busy: "AI przygotowuje",
} as const;

/** Blat w kroku 3: wszystkie slajdy obok siebie, jak na stole podświetlanym. */
export function DeckTable({ p, entries, onOpen }: { p: Presentation; entries: SlideEntry[]; onOpen: (id: string) => void }) {
  return (
    <ol className="deck-table" aria-label="Wszystkie slajdy" data-testid="deck-table">
      <li>
        <CoverPreview {...coverText(p)} />
        <button type="button" className="deck-open" aria-label="Slajd 1: Slajd tytułowy" onClick={() => onOpen(COVER)} />
        <p className="deck-note">1. Slajd tytułowy</p>
      </li>
      {entries.map((e) => (
        <li key={e.id} data-state={e.state}>
          {e.slide ? <SlidePreview draft={e.slide.draft} /> : <div className="slide-blank" />}
          <button
            type="button"
            className="deck-open"
            aria-label={`Slajd ${e.no}: ${e.item.title}${NOTE[e.state] ? `, ${NOTE[e.state]}` : ""}`}
            onClick={() => onOpen(e.id)}
          />
          <p className="deck-note">
            {e.no}. {NOTE[e.state] || e.item.title}
          </p>
        </li>
      ))}
    </ol>
  );
}
