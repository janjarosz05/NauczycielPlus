/** Fokus po zmianie na ekranie: bez skoku strony, a gdy cel jest poza widokiem, tylko tyle przewinięcia, ile trzeba. */
export function focusOn(el: HTMLElement | null | undefined) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest" });
}

/** Pierwsze pole do pisania w formularzu, który właśnie się otworzył. */
export const firstField = (root: ParentNode | null | undefined) =>
  root?.querySelector<HTMLElement>("textarea, select, input:not([type=radio], [type=checkbox])");

/**
 * Para przycisków „wyżej” i „niżej” (data-move="-1" i data-move="1"). Na skraju listy kliknięty się wyłącza,
 * a przeniesione zadanie może stanąć na innej stronie kartki, więc fokus szuka pary jeszcze raz po zmianie.
 */
export function focusMovePair(root: () => ParentNode | null | undefined, dir: -1 | 1) {
  setTimeout(() => {
    const at = (d: number) => root()?.querySelector<HTMLButtonElement>(`[data-move="${d}"]:enabled`);
    (at(dir) ?? at(-dir))?.focus({ preventScroll: true });
  });
}
