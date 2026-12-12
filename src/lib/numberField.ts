/** Opcje pola liczbowego: zakres i to, czy liczba ma być całkowita (domyślnie tak). */
export interface NumberOpts {
  min?: number;
  max?: number;
  integer?: boolean;
}

/** Pełna liczba zapisana w jednym z dozwolonych formatów, np. "4", "-2", "0.5". */
const COMPLETE = /^-?\d+(\.\d+)?$/;
/** Tekst, który da się zamienić na liczbę przy wyjściu z pola, np. "1," albo ".5". */
const LENIENT = /^-?(\d+\.?\d*|\.\d+)$/;

/**
 * Zwraca liczbę, gdy tekst jest pełną i poprawną liczbą w zakresie, w przeciwnym razie null.
 * Używane podczas pisania, więc niepełny tekst ("", "-", "1,") po prostu daje null.
 */
export function parseNumberText(text: string, opts: NumberOpts): number | null {
  const integer = opts.integer ?? true;
  const s = text.trim();
  const dotted = integer ? s : s.replace(",", ".");
  if (!COMPLETE.test(dotted)) return null;
  const n = Number(dotted);
  if (integer && !Number.isInteger(n)) return null;
  if (opts.min !== undefined && n < opts.min) return null;
  if (opts.max !== undefined && n > opts.max) return null;
  return n;
}

/**
 * Wartość do zapisania przy wyjściu z pola (blur, Enter).
 * Liczba ułamkowa przy integer zaokrąglana jest w górę od połowy (2,5 -> 3).
 * Wynik jest przycinany do [min, max]. Pusty lub nie-liczbowy tekst daje fallback.
 */
export function commitNumberText(text: string, opts: NumberOpts, fallback: number): number {
  const s = text.trim().replace(",", ".");
  if (!LENIENT.test(s)) return fallback;
  let n = Number(s);
  if (opts.integer ?? true) n = Math.round(n);
  if (opts.min !== undefined) n = Math.max(opts.min, n);
  if (opts.max !== undefined) n = Math.min(opts.max, n);
  return n;
}

/** Zapis liczby w polskim stylu: ułamek z przecinkiem, np. 0.5 -> "0,5". */
export function formatNumberText(n: number): string {
  return String(n).replace(".", ",");
}
