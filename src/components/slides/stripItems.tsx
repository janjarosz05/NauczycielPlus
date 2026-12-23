import type { StripItem } from "@/components/bench/Strip";
import type { Presentation } from "@/lib/types";
import { COVER, coverText, type SlideEntry } from "./deck";
import { CoverPreview, SlidePreview } from "./SlidePreview";

/** Taśma: slajd tytułowy i po jednym miejscu na każdy punkt konspektu. Ta sama w kroku 2 i w edytorze. */
export const stripItems = (p: Presentation, entries: SlideEntry[]): StripItem[] => [
  { id: COVER, no: 1, title: "Slajd tytułowy", state: "kept", thumb: <CoverPreview {...coverText(p)} /> },
  ...entries.map((e) => ({
    id: e.id,
    no: e.no,
    title: e.item.title,
    state: e.state,
    thumb: e.slide ? <SlidePreview draft={e.slide.draft} /> : null,
  })),
];
