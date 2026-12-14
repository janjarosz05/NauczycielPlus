/**
 * POST /api/ai: jedyne miejsce, które rozmawia z OpenAI. Klucz zna tylko serwer (zmienne na Vercelu),
 * przeglądarka wysyła prośbę i kod dostępu. Cała logika jest w lib/ai/server/handle.ts.
 */
import { DailyBudget, RateLimiter } from "@/lib/ai/server/guards";
import { handleAiRequest } from "@/lib/ai/server/handle";

/** Model z rozumowaniem potrafi myśleć ponad minutę przy 20 zadaniach. */
export const maxDuration = 120;

// Liczniki żyją w pamięci instancji serwera (zob. guards.ts: to hamulec, nie twardy sufit).
const budget = new DailyBudget();
const limiter = new RateLimiter();

export async function POST(request: Request) {
  return handleAiRequest(request, { env: process.env, budget, limiter, log: (line) => console.info(line) });
}
