/**
 * Podział podglądu arkusza na strony, tą samą regułą, którą układa plik PDF: zadania nie dzielą się między
 * strony, a gdy na ostatnią stronę spada tylko końcówka, arkusz układa się ciaśniej, o ile to oszczędza
 * kartkę (fit.ts). Wysokości tekstu mierzy przeglądarka, a miejsce na pisanie liczymy ze stylu.
 */
import type { TaskType } from "../types";
import { SPILL } from "./fit";
import { GRID_PT, MAX_TIGHTEN, gridRowsFor, tightenStyle, writingLinesFor, type SheetStyle } from "./sheetStyle";

/** Strona A4 w punktach. */
export const A4 = { width: 595.28, height: 841.89 };

/** Wysokość wiersza Roboto względem wielkości pisma: PDF mnoży przez nią odstęp między wierszami. */
export const ROBOTO_LINE = 1.171875;

/** Wysokość miejsca na treść: PDF zostawia na dole 8 pt więcej, bo jest tam stopka. */
export const contentHeight = (st: SheetStyle) => A4.height - 2 * st.margin - 8;

export interface Block {
  /** Wysokość samego tekstu (z ramką), bez miejsca na pisanie. */
  text: number;
  /** Zadanie, które dostaje linie albo kratkę. Brak pola: nagłówek, wiersz klucza. */
  task?: { type: TaskType; points: number };
  /** Nagłówek tabeli powtarzany, gdy od tego bloku zaczyna się nowa strona (klucz). */
  lead?: number;
}

/** Miejsce na pisanie pod zadaniem, w punktach. */
export function writingHeight(task: Block["task"], st: SheetStyle): number {
  if (!task) return 0;
  const lines = writingLinesFor(task.type, st, task.points);
  if (!lines) return 0;
  return st.answer === "grid" ? gridRowsFor(task.type, st, task.points) * GRID_PT + 9 : lines * st.lineGap + 4;
}

export interface Pages {
  /** Od którego bloku zaczyna się każda strona. */
  starts: number[];
  /** Jaka część ostatniej strony jest zapisana (0–1). */
  lastPageFill: number;
}

export function paginate(blocks: readonly Block[], st: SheetStyle): Pages {
  const room = contentHeight(st);
  const starts = [0];
  let y = 0;
  blocks.forEach((b, i) => {
    const height = b.text + writingHeight(b.task, st);
    if (y > 0 && y + height > room) {
      starts.push(i);
      y = b.lead ?? 0;
    }
    y += height + (b.task ? st.taskGap : 0);
  });
  return { starts, lastPageFill: Math.min(1, y / room) };
}

/** Najmniej ściśnięty układ, który oszczędza kartkę. Bez `tighten` (klucz, wersja dostosowana) nic nie ściskamy. */
export function layoutPreview(blocks: readonly Block[], st: SheetStyle, tighten: boolean): Pages & { level: number } {
  const first = paginate(blocks, st);
  if (tighten && first.starts.length > 1 && first.lastPageFill < SPILL) {
    for (let level = 1; level <= MAX_TIGHTEN; level++) {
      const next = paginate(blocks, tightenStyle(st, level));
      if (next.starts.length < first.starts.length) return { ...next, level };
    }
  }
  return { ...first, level: 0 };
}
