/**
 * Kąty na wykresach, tak jak w szkole: funkcje trygonometryczne w radianach dostają oś x
 * z podziałką π/2, π, 3π/2…, a wzór z „x°” (np. sin(x°)) oś w stopniach: 90°, 180°…
 */

/** Jak podpisać oś x: zwykłe liczby, wielokrotności π albo stopnie. */
export type XAxisMode = "num" | "pi" | "deg";

/** Funkcja trygonometryczna, w której nawiasie stoi x, np. sin(x), cos(2x + 1). Samo sin(30°) to tylko liczba. */
const TRIG = /(sin|cos|tg|tan|ctg|cot)\s*\([^)]*x/;

export function xAxisMode(fn: string): XAxisMode {
  const f = fn.toLowerCase();
  if (/x\s*°/.test(f)) return "deg";
  if (TRIG.test(f)) return "pi";
  return "num";
}

/** Zakres osi x, gdy scena go nie podaje: dwa okresy dla radianów, pełny obrót dla stopni. */
export function defaultXRange(fn: string): [number, number] {
  const mode = xAxisMode(fn);
  if (mode === "pi") return [-2 * Math.PI, 2 * Math.PI];
  if (mode === "deg") return [0, 360];
  return [-5, 5];
}

/** Krok podziałki w radianach: π/4, π/2, π albo 2π, żeby na osi było najwyżej kilka podpisów. */
export function piStep(span: number): number {
  const eps = 1e-9;
  if (span <= 1.5 * Math.PI + eps) return Math.PI / 4;
  if (span <= 4 * Math.PI + eps) return Math.PI / 2;
  if (span <= 8 * Math.PI + eps) return Math.PI;
  return 2 * Math.PI;
}

/** Krok podziałki w stopniach: 15°, 30°, 45°, 90°, 180° albo 360°. */
export function degStep(span: number): number | null {
  return [15, 30, 45, 90, 180, 360].find((s) => span / s <= 6 + 1e-9) ?? null;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Wielokrotność π jako ułamek, np. 3π/2 → [3, 2]. Null, gdy liczba nie jest wielokrotnością π/4. */
export function piFraction(v: number): [number, number] | null {
  const q = v / (Math.PI / 4);
  const n = Math.round(q);
  if (Math.abs(q - n) > 1e-6) return null;
  const g = gcd(Math.abs(n), 4);
  return [n / g, 4 / g];
}

/**
 * Zapis wielokrotności π: „π/2”, „−π”, „3π/2”, „2π”. Null, gdy to nie wielokrotność π/4.
 * `minus` pozwala wybrać znak: typograficzny na ekran, zwykły do kodu sceny.
 */
export function piText(v: number, minus = "−"): string | null {
  const f = piFraction(v);
  if (!f) return null;
  const [num, den] = f;
  if (num === 0) return "0";
  const sign = num < 0 ? minus : "";
  const a = Math.abs(num);
  const head = a === 1 ? "π" : `${a}π`;
  return den === 1 ? sign + head : `${sign}${head}/${den}`;
}

/**
 * Podpis wartości na osi x albo przy punkcie: „π/2” przy funkcjach trygonometrycznych,
 * „90°” przy wzorze w stopniach, a w pozostałych przypadkach zwykła liczba (`fmt`).
 */
export function angleText(v: number, mode: XAxisMode, fmt: (n: number) => string): string {
  if (mode === "pi") return piText(v) ?? fmt(v);
  if (mode === "deg") return `${fmt(v)}°`;
  return fmt(v);
}
