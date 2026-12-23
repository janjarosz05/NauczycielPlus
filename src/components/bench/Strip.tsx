"use client";

import { useEffect, useRef, type ReactNode } from "react";

export type StripState = "waiting" | "kept" | "empty" | "busy";

export interface StripItem {
  id: string;
  no: number;
  title: string;
  state: StripState;
  /** Miniatura 16:9. */
  thumb: ReactNode;
}

const MARK: Record<StripState, string> = { waiting: "?", kept: "✓", empty: "·", busy: "…" };

/** Stan słowami, dla czytnika ekranu. „Slajd zaakceptowany”, ale „scena zaakceptowana”. */
const says = (state: StripState, feminine: boolean) =>
  ({
    waiting: "czeka na Twoją decyzję",
    kept: feminine ? "zaakceptowana" : "zaakceptowany",
    empty: feminine ? "pusta" : "pusty",
    busy: "AI przygotowuje",
  })[state];

/** Taśma wszystkich slajdów albo scen: widać, gdzie jesteś i co czeka na decyzję. */
export function Strip({
  label,
  one,
  feminine = false,
  items,
  current,
  onSelect,
}: {
  /** Nazwa listy dla czytnika ekranu, np. „Slajdy”. */
  label: string;
  /** Jedna sztuka, np. „Slajd”. */
  one: string;
  /** „Scena” jest rodzaju żeńskiego. */
  feminine?: boolean;
  items: StripItem[];
  current: string | null;
  onSelect: (id: string) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);
  return (
    <ol ref={list} className="strip" aria-label={label}>
      {items.map((i) => (
        <li key={i.id}>
          <button
            type="button"
            className="strip-item"
            aria-current={i.id === current ? "true" : undefined}
            aria-label={`${one} ${i.no}: ${i.title} (${says(i.state, feminine)})`}
            onClick={() => onSelect(i.id)}
          >
            <span className="strip-thumb" aria-hidden>
              {i.thumb}
            </span>
            <span className="strip-label" aria-hidden>
              <span className="strip-mark" data-state={i.state}>
                {MARK[i.state]}
              </span>
              <span className="truncate">
                {i.no}. {i.title}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
