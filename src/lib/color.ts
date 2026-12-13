/**
 * Rachunki na kolorach w zapisie #RRGGBB: jasność i kontrast według WCAG oraz mieszanie.
 * Bez zależności, żeby korzystały z nich i motywy, i edytor własnego motywu.
 */

export const isHexColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Kolor w jednolitym zapisie: wielkie litery, z krzyżykiem. Przyjmuje też „abc”, „#abc” i „aabbcc”. */
export function normalizeHex(v: string): string | null {
  const s = v.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) return `#${[...s].map((c) => c + c).join("")}`.toUpperCase();
  if (/^[0-9a-f]{6}$/i.test(s)) return `#${s}`.toUpperCase();
  return null;
}

function channels(hex: string): [number, number, number] {
  const s = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as [number, number, number];
}

const toHex = (rgb: number[]) =>
  `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

/** Jasność koloru według WCAG (0 czarny, 1 biały). */
export function luminance(hex: string): number {
  if (!isHexColor(hex)) return Number.NaN;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = channels(hex).map((v) => lin(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Kontrast dwóch kolorów według WCAG: od 1 (ten sam kolor) do 21 (czarny na białym). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Kolor pośredni: t = 0 daje a, t = 1 daje b. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [channels(a), channels(b)];
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

export const WHITE = "#FFFFFF";
export const BLACK = "#000000";

/** Ten z kolorów, który na danym tle ma największy kontrast. */
export function bestOn(background: string, candidates: readonly string[]): string {
  return candidates.reduce((best, c) => (contrast(c, background) > contrast(best, background) ? c : best));
}

/**
 * Najmniejsza zmiana koloru w stronę `target` (zwykle bieli albo czerni), po której `ok` jest spełnione.
 * Odcień zostaje ten sam, zmienia się tylko jasność. Gdy nawet sam `target` nie wystarcza, zwraca null.
 */
export function nudge(color: string, target: string, ok: (c: string) => boolean, steps = 100): string | null {
  for (let i = 0; i <= steps; i++) {
    const c = mix(color, target, i / steps);
    if (ok(c)) return c;
  }
  return null;
}
