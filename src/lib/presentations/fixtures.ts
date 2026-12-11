// Dane przykładowe do testów jednostkowych.
import type { Presentation, SlideDraft } from "../types";
import { setOutlineFromAi } from "./ops";

export const slideDraft = (title: string, extra: Partial<SlideDraft> = {}): SlideDraft => ({
  title,
  bullets: [`${title}: punkt 1`, `${title}: punkt 2`],
  notes: `Notatki: ${title}`,
  rationale: "",
  ...extra,
});

/** Prezentacja z konspektem od AI (3 punkty: o1, o2, o3), jeszcze bez slajdów. */
export function samplePresentation(): Presentation {
  const empty: Presentation = {
    id: "p1",
    title: "Fotosynteza",
    subject: "biologia",
    level: "7 klasa",
    topic: "fotosynteza",
    context: "",
    stage: "outline",
    outline: [],
    slides: [],
    createdAt: 1,
    updatedAt: 1,
  };
  return setOutlineFromAi(
    empty,
    [
      { title: "Wstęp", goal: "cel 1" },
      { title: "Jak to działa?", goal: "cel 2" },
      { title: "Podsumowanie", goal: "cel 3" },
    ],
    ["o1", "o2", "o3"],
  );
}
