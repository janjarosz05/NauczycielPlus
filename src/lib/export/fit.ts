/**
 * „Mniej kartek”: prosty algorytm układu arkusza, bez sieci neuronowych.
 *
 * Arkusz układamy próbnie i patrzymy, gdzie kończy się treść. Jeśli na ostatnią stronę spada
 * tylko końcówka (mniej niż SPILL strony), układamy go jeszcze raz trochę ciaśniej: mniej linii
 * do pisania i mniejsze odstępy, ale to samo pismo. Bierzemy pierwszy układ, który oszczędza kartkę;
 * jeśli żaden nie oszczędza, zostaje zwykły. Przy 30 uczniach jedna kartka mniej to 30 kartek mniej.
 */
import type { TDocumentDefinitions } from "pdfmake/interfaces";

/** Wynik próbnego ułożenia: liczba stron i jaka część ostatniej strony jest zapisana (0–1). */
export interface Layout {
  pages: number;
  lastPageFill: number;
}

/** Na ostatniej stronie jest mniej niż tyle treści: warto spróbować ścisnąć arkusz o tę jedną stronę. */
export const SPILL = 0.35;

const END_ID = "koniec-tresci";

/**
 * Dokleja do dokumentu niewidoczny znacznik końca treści i odczytuje, gdzie wypadł.
 * `layout()` ma sens dopiero po ułożeniu dokumentu przez pdfmake (np. po getBlob albo getBuffer).
 */
export function probe(def: TDocumentDefinitions): { def: TDocumentDefinitions; layout: () => Layout } {
  let end: { pageNumber: number; verticalRatio: number } | undefined;
  const content = Array.isArray(def.content) ? def.content : [def.content];
  const probed: TDocumentDefinitions = {
    ...def,
    content: [...content, { text: " ", fontSize: 1, lineHeight: 1, id: END_ID }],
    pageBreakBefore: (node) => {
      if (node.id === END_ID) end = node.startPosition as { pageNumber: number; verticalRatio: number };
      return false;
    },
  };
  return {
    def: probed,
    layout: () => {
      if (!end) throw new Error("Dokument nie został jeszcze ułożony.");
      return { pages: end.pageNumber, lastPageFill: Math.min(1, Math.max(0, end.verticalRatio)) };
    },
  };
}

/**
 * Wybiera najmniej ściśnięty układ, który oszczędza kartkę. `render(poziom)` układa arkusz
 * (0 to układ zwykły) i zwraca gotowy wynik razem z próbnym ułożeniem.
 */
export async function fitPages<T>(
  render: (tighten: number) => Promise<{ result: T; layout: Layout }>,
  maxTighten: number,
): Promise<{ result: T; tighten: number; layout: Layout }> {
  const first = await render(0);
  if (first.layout.pages < 2 || first.layout.lastPageFill >= SPILL) return { ...first, tighten: 0 };
  for (let level = 1; level <= maxTighten; level++) {
    const next = await render(level);
    if (next.layout.pages < first.layout.pages) return { ...next, tighten: level };
  }
  return { ...first, tighten: 0 };
}
