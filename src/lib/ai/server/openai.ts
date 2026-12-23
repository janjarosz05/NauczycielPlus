/**
 * Jedno wywołanie OpenAI (Responses API) z odpowiedzią w ustalonym formacie.
 * Tylko serwer: klucz przychodzi z konfiguracji i nigdy nie wraca do przeglądarki.
 *
 * Ponawiamy tylko to, co ma szansę się udać za chwilę (przeciążenie, chwilowy limit zapytań).
 * Brak środków na koncie, zły klucz albo zły model od razu zamieniamy na komunikat po polsku.
 */
import { AIError } from "../errors";
import type { AiRequestSpec } from "./prompts";

export const OPENAI_URL = "https://api.openai.com/v1/responses";

export interface OpenAICallOptions {
  apiKey: string;
  model: string;
  /** Wysiłek rozumowania (np. "low"). Pusty: nie wysyłamy tego ustawienia. */
  effort: string;
  fetchImpl?: typeof fetch;
  /** Ile prób najwyżej (pierwsza + ponowienia). */
  attempts?: number;
  /** Czas na wszystkie próby razem, w ms. Trasa ma maxDuration 120 s, więc zostawiamy zapas na odpowiedź. */
  deadlineMs?: number;
  /** Czekanie między próbami (w testach zastępujemy je natychmiastowym). */
  sleep?: (ms: number) => Promise<void>;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface OpenAIErrorBody {
  code?: string | null;
  type?: string | null;
  message?: string | null;
  param?: string | null;
}

/** Kody błędów 429, które znaczą „pieniądze się skończyły”, a nie „za dużo naraz”. */
const BUDGET_CODES = /insufficient_quota|spend_limit|billing|credit/i;

/** Błąd OpenAI → błąd dla nauczyciela. `retry`: czy warto spróbować jeszcze raz. */
export function mapOpenAIError(status: number, err: OpenAIErrorBody, model: string): { error: AIError; retry: boolean } {
  const code = `${err.code ?? ""} ${err.type ?? ""}`;
  if (status === 401) {
    return { error: new AIError("config", "AI na tej stronie przestało działać (klucz OpenAI). Daj znać osobie, która prowadzi stronę. Twoja praca jest zapisana."), retry: false };
  }
  if (status === 403) {
    return { error: new AIError("config", "OpenAI nie wpuszcza tego klucza do modelu albo z tego regionu. Właściciel strony musi to sprawdzić."), retry: false };
  }
  if (status === 404 || /model_not_found/.test(code)) {
    return { error: new AIError("config", `AI na tej stronie jest źle ustawione (model „${model}”). Daj znać osobie, która prowadzi stronę. Twoja praca jest zapisana.`), retry: false };
  }
  if (status === 429) {
    if (BUDGET_CODES.test(code)) {
      return { error: new AIError("budget", "Na koncie OpenAI skończyły się środki albo miesięczny limit. Twoja praca jest zapisana; AI wróci, gdy właściciel strony doładuje konto."), retry: false };
    }
    return { error: new AIError("limit"), retry: true };
  }
  if (status >= 500) {
    return { error: new AIError("network", "Serwery OpenAI chwilowo nie odpowiadają. Twoja praca jest zapisana, spróbuj za chwilę."), retry: true };
  }
  return { error: new AIError("unknown", "OpenAI odrzuciło zapytanie. To błąd aplikacji, nie Twój; Twoja praca jest zapisana."), retry: false };
}

/** Odstęp przed kolejną próbą: 1 s, 2 s…, a gdy OpenAI poda Retry-After, co najmniej tyle (najwyżej 10 s). */
export function backoffMs(attempt: number, retryAfter: string | null): number {
  const base = 1000 * 2 ** (attempt - 1);
  const asked = Number(retryAfter) > 0 ? Number(retryAfter) * 1000 : 0;
  return Math.min(Math.max(base, asked), 10_000);
}

interface ResponsesBody {
  status?: string;
  incomplete_details?: { reason?: string } | null;
  error?: { message?: string } | null;
  output?: { type?: string; content?: { type?: string; text?: string; refusal?: string }[] }[];
  output_text?: string;
  usage?: { input_tokens?: number; output_tokens?: number };
}

/** Tekst odpowiedzi (albo odmowa), z kontrolą, czy odpowiedź nie jest ucięta. */
export function extractText(data: ResponsesBody): string {
  if (data.status === "incomplete") {
    throw new AIError(
      "format",
      data.incomplete_details?.reason === "max_output_tokens"
        ? "Odpowiedź AI była za długa i się ucięła. Spróbuj poprosić o mniej naraz."
        : "Odpowiedź AI jest niepełna. Spróbuj jeszcze raz.",
    );
  }
  if (data.status === "failed") throw new AIError("unknown");
  const parts = (data.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
  const refusal = parts.find((c) => c.type === "refusal");
  if (refusal) throw new AIError("format", `AI odmówiło przygotowania tej treści: ${refusal.refusal ?? "bez powodu"}.`);
  const text = parts.filter((c) => c.type === "output_text").map((c) => c.text ?? "").join("");
  if (text) return text;
  if (typeof data.output_text === "string" && data.output_text) return data.output_text;
  throw new AIError("format", "AI oddało pustą odpowiedź. Spróbuj jeszcze raz.");
}

/**
 * Woła model i zwraca sprawdzony wynik (`spec.parse`) razem ze zużyciem tokenów.
 * Niepoprawny JSON (rzadki) dostaje jedną cichą powtórkę.
 */
export async function callOpenAI<R>(spec: AiRequestSpec<R>, opts: OpenAICallOptions): Promise<{ result: R; usage: Usage }> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? realSleep;
  const attempts = opts.attempts ?? 3;
  const body: Record<string, unknown> = {
    model: opts.model,
    instructions: spec.instructions,
    input: spec.input,
    text: { format: { type: "json_schema", name: spec.name, strict: true, schema: spec.schema } },
    max_output_tokens: spec.maxOutputTokens,
    store: false,
  };
  if (opts.effort) body.reasoning = { effort: opts.effort };

  const usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let attempt = 1;
  const deadline = Date.now() + (opts.deadlineMs ?? 110_000);
  const timeLeft = () => deadline - Date.now();
  /** Ponawiamy tylko wtedy, gdy po odczekaniu zostanie sensowny czas na odpowiedź modelu. */
  const canRetry = (wait: number) => attempt < attempts && timeLeft() - wait > 15_000;
  let jsonRetry = false;
  for (;;) {
    let res: Response;
    try {
      res = await fetchImpl(OPENAI_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Math.max(1, timeLeft())),
      });
    } catch {
      const wait = backoffMs(attempt, null);
      if (canRetry(wait)) {
        attempt++;
        await sleep(wait);
        continue;
      }
      throw new AIError("network", "Serwer strony nie połączył się z OpenAI. Twoja praca jest zapisana, spróbuj za chwilę.");
    }

    if (!res.ok) {
      const err: OpenAIErrorBody = ((await res.json().catch(() => ({}))) as { error?: OpenAIErrorBody }).error ?? {};
      // Część modeli nie przyjmuje ustawienia „reasoning”: wtedy raz próbujemy bez niego.
      if (res.status === 400 && body.reasoning && /reasoning/i.test(`${err.param ?? ""} ${err.message ?? ""}`)) {
        delete body.reasoning;
        continue;
      }
      const { error, retry } = mapOpenAIError(res.status, err, opts.model);
      const wait = backoffMs(attempt, res.headers.get("retry-after"));
      if (retry && canRetry(wait)) {
        attempt++;
        await sleep(wait);
        continue;
      }
      throw error;
    }

    const data = (await res.json().catch(() => null)) as ResponsesBody | null;
    if (!data) throw new AIError("format");
    usage.inputTokens += data.usage?.input_tokens ?? 0;
    usage.outputTokens += data.usage?.output_tokens ?? 0;
    const text = extractText(data);
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      if (!jsonRetry) {
        jsonRetry = true;
        continue;
      }
      throw new AIError("format");
    }
    return { result: spec.parse(value), usage };
  }
}
