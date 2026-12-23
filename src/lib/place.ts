/** Gdzie na ekranie położyć wysuwaną listę albo dymek, żeby zmieściły się w oknie. */

export interface Box {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

export interface Place {
  top: number;
  left: number;
  maxHeight: number;
}

const MARGIN = 8;
/** Lista nigdy nie jest niższa niż trzy wiersze, nawet gdy przycisk stoi przy krawędzi okna. */
const LEAST = 132;

/**
 * Pod przyciskiem, a gdy tam brakuje miejsca i nad nim jest go więcej, to nad nim.
 * `prefer: "above"` odwraca kolejność (dymki, żeby nie zasłaniał ich kursor).
 */
export function placeNear(
  anchor: Box,
  size: { width: number; height: number },
  view: { width: number; height: number },
  { gap = 6, prefer = "below", center = false }: { gap?: number; prefer?: "below" | "above"; center?: boolean } = {},
): Place {
  const above = anchor.top - gap - MARGIN;
  const below = view.height - anchor.bottom - gap - MARGIN;
  const up = prefer === "above" ? size.height <= above || above > below : size.height > below && above > below;
  const maxHeight = Math.max(LEAST, up ? above : below);
  const height = Math.min(size.height, maxHeight);
  const left = center ? anchor.left + (anchor.width - size.width) / 2 : anchor.left;
  return {
    top: Math.max(MARGIN, up ? anchor.top - gap - height : Math.min(anchor.bottom + gap, view.height - MARGIN - height)),
    left: Math.max(MARGIN, Math.min(left, view.width - MARGIN - size.width)),
    maxHeight,
  };
}
