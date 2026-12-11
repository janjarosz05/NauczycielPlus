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
