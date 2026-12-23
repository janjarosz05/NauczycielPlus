import type { StripState } from "@/components/bench/Strip";
import * as ops from "@/lib/presentations/ops";
import type { OutlineItem, Presentation, SlideProposal } from "@/lib/types";

/** Slajd tytułowy nie ma punktu w konspekcie, a na taśmie i tak stoi jako pierwszy. */
export const COVER = "cover";

/** Miejsce w prezentacji: punkt konspektu i jego slajd, o ile już jest. */
export interface SlideEntry {
  id: string;
  /** Numer slajdu w pliku: 1 to slajd tytułowy. */
  no: number;
  item: OutlineItem;
  slide?: SlideProposal;
  state: StripState;
}

export const slideEntries = (p: Presentation, generating: string[]): SlideEntry[] =>
  p.outline.map((item, i) => {
    const slide = ops.currentSlide(p, item.id);
    const state = generating.includes(item.id) ? "busy" : !slide ? "empty" : ops.isKeptSlide(slide) ? "kept" : "waiting";
    return { id: item.id, no: i + 2, item, slide, state };
  });

/** Następny slajd, który czeka na decyzję: najpierw dalsze, potem wcześniejsze. */
export function nextWaiting(entries: SlideEntry[], from: string): SlideEntry | undefined {
  const at = entries.findIndex((e) => e.id === from);
  return [...entries.slice(at + 1), ...entries.slice(0, Math.max(at, 0))].find((e) => e.state === "waiting");
}

export const coverText = (p: Presentation) => ({
  title: p.title || "Prezentacja",
  subtitle: [p.subject, p.level].filter(Boolean).join(" · "),
});
