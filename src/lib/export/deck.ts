/**
 * Model prezentacji do eksportu. Trafiają do niego wyłącznie slajdy,
 * które nauczyciel zaakceptował albo poprawił, w kolejności konspektu.
 */
import { deck } from "../presentations/ops";
import { resolveTheme, type Theme } from "../themes";
import type { Presentation } from "../types";
import { fileBaseName } from "./sheet";

export interface DeckSlide {
  title: string;
  bullets: string[];
  notes: string;
}

export interface DeckModel {
  title: string;
  subtitle: string;
  /** Motyw wyglądu (gotowy albo własny nauczyciela): wybrany przy prezentacji albo domyślny z profilu. */
  theme: Theme;
  slides: DeckSlide[];
}

/** `theme`: motyw, który widać w edytorze; bez niego motyw zapisany przy prezentacji albo domyślny. */
export function buildDeck(p: Presentation, theme: Theme = resolveTheme(p.theme)): DeckModel {
  return {
    theme,
    title: p.title.trim() || "Prezentacja",
    subtitle: [p.subject, p.level].map((s) => s.trim()).filter(Boolean).join(" · "),
    slides: deck(p).map(({ slide }) => ({
      title: slide.draft.title.trim(),
      bullets: slide.draft.bullets.map((b) => b.trim()).filter(Boolean),
      notes: slide.draft.notes.trim(),
    })),
  };
}

export const deckFileName = (m: DeckModel) => `${fileBaseName(m.title)}.pptx`;
