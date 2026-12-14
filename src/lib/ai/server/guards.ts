/**
 * Zabezpieczenia trasy /api/ai: konfiguracja z serwera, kod dostępu, dzienny limit wydatków
 * i limit zapytań z jednego adresu.
 *
 * Uczciwie o granicach: limit wydatków i limit zapytań liczy każda instancja serwera osobno,
 * w pamięci. Na Vercelu instancji może być kilka, a po uśpieniu licznik startuje od zera. To
 * hamulec na zwykły dzień, nie twardy sufit. Twardy sufit ustawia się w panelu OpenAI
 * (miesięczny limit klucza albo projektu): zob. README.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export interface ServerConfig {
  apiKey: string;
  accessCode: string;
  model: string;
  effort: string;
  dailyLimitUsd: number;
  ratePerMinute: number;
}

export const DEFAULT_MODEL = "gpt-6-luna";
export const DEFAULT_DAILY_LIMIT_USD = 2;
export const DEFAULT_RATE_PER_MINUTE = 60;

/** Nazwy zmiennej z kluczem, które przyjmujemy (Vercel rozróżnia wielkość liter). */
export const KEY_NAMES = ["OPENAI_API_KEY", "openai_api_key", "OPEN_AI_KEY"] as const;

type Env = Record<string, string | undefined>;

const positive = (v: string | undefined, fallback: number) => {
  const n = Number(v?.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function readConfig(env: Env): ServerConfig {
  const effort = env.OPENAI_EFFORT?.trim();
  return {
    apiKey: KEY_NAMES.map((k) => env[k]?.trim()).find(Boolean) ?? "",
    accessCode: env.NP_ACCESS_CODE?.trim() ?? "",
    model: env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
    effort: effort === undefined || effort === "" ? "low" : effort === "none" ? "" : effort,
    dailyLimitUsd: positive(env.NP_DAILY_LIMIT_USD, DEFAULT_DAILY_LIMIT_USD),
    ratePerMinute: Math.round(positive(env.NP_RATE_PER_MINUTE, DEFAULT_RATE_PER_MINUTE)),
  };
}

/** Czego brakuje na serwerze, po polsku, bez wartości. Pusta lista: można pracować. */
export function missingConfig(c: ServerConfig): string[] {
  const out: string[] = [];
  if (!c.apiKey) out.push("klucz OpenAI (zmienna OPENAI_API_KEY)");
  if (!c.accessCode) out.push("kod dostępu (zmienna NP_ACCESS_CODE)");
  return out;
}

/** Porównanie kodu w stałym czasie: odpowiedź nie zdradza, ile pierwszych znaków się zgadza. */
export function codeMatches(given: string | null | undefined, expected: string): boolean {
  if (!expected || !given) return false;
  const h = (s: string) => createHash("sha256").update(s.trim()).digest();
  return timingSafeEqual(h(given), h(expected));
}

/** Ceny w USD za milion tokenów (wejście, wyjście). Sprawdzone 13.12.2026. */
const PRICES: Record<string, [number, number]> = {
  "gpt-6-luna": [0.1, 0.5],
  "gpt-6.1-terra": [1, 5],
};
/** Model spoza listy liczymy drogo, żeby dzienny limit raczej hamował za wcześnie niż za późno. */
const UNKNOWN_PRICE: [number, number] = [5, 20];

export function costUsd(model: string, inputTokens: number, outputTokens: number): number {
  const [pin, pout] = PRICES[model] ?? UNKNOWN_PRICE;
  return (inputTokens * pin + outputTokens * pout) / 1_000_000;
}

/** Dzień w Polsce (RRRR-MM-DD): limit dzienny zeruje się o północy czasu polskiego. */
export const polishDay = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);

export class DailyBudget {
  private day = "";
  private spent = 0;

  constructor(private readonly now: () => number = Date.now) {}

  private roll() {
    const d = polishDay(this.now());
    if (d !== this.day) {
      this.day = d;
      this.spent = 0;
    }
  }

  spentToday(): number {
    this.roll();
    return this.spent;
  }

  canSpend(limitUsd: number): boolean {
    return this.spentToday() < limitUsd;
  }

  add(usd: number) {
    this.roll();
    this.spent += usd;
  }
}

/** Najwyżej `limit` zapytań na minutę z jednego adresu (okno przesuwne). */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(private readonly now: () => number = Date.now) {}

  allow(key: string, limit: number): boolean {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((x) => t - x < 60_000);
    if (recent.length >= limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(t);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) {
      for (const [k, v] of this.hits) if (!v.some((x) => t - x < 60_000)) this.hits.delete(k);
    }
    return true;
  }
}

/** Adres klienta za proxy Vercela: pierwszy z x-forwarded-for. */
export function clientKey(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
}
