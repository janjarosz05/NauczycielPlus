/**
 * Polska odmiana po liczebniku: 1 zadanie, 2–4 zadania, 5 zadań, 12–14 zadań, 22 zadania.
 * Działa też dla czasowników: 1 czeka, 2 czekają, 5 czeka.
 */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return few;
  return many;
}

/** Liczba po polsku, z przecinkiem i najwyżej dwoma miejscami: 1.5 → „1,5”, 0.30000000000000004 → „0,3”. */
export const plPoints = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Kiedy coś się zmieniło, po ludzku: „przed chwilą”, „5 minut temu”, „wczoraj”, „3 dni temu”,
 * a po tygodniu data (np. „2 grudnia”, z rokiem, gdy to inny rok).
 */
export function ago(then: number, now: number): string {
  const diff = Math.max(0, now - then);
  if (diff < MINUTE) return "przed chwilą";
  if (diff < HOUR) {
    const m = Math.floor(diff / MINUTE);
    return `${m} ${plural(m, "minutę", "minuty", "minut")} temu`;
  }
  if (diff < DAY) {
    const h = Math.floor(diff / HOUR);
    return h === 1 ? "godzinę temu" : `${h} ${plural(h, "godzinę", "godziny", "godzin")} temu`;
  }
  const start = (t: number) => new Date(new Date(t).setHours(0, 0, 0, 0)).getTime();
  const days = Math.round((start(now) - start(then)) / DAY);
  if (days <= 1) return "wczoraj";
  if (days < 7) return `${days} dni temu`;
  const sameYear = new Date(then).getFullYear() === new Date(now).getFullYear();
  return new Date(then).toLocaleDateString("pl-PL", sameYear ? { day: "numeric", month: "long" } : { day: "numeric", month: "long", year: "numeric" });
}
