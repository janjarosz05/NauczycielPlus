/**
 * Serce trasy /api/ai, bez Next.js: dostaje prośbę i środowisko, oddaje odpowiedź.
 * Dzięki temu testy sprawdzają całą drogę (kod dostępu, limity, OpenAI, sprawdzanie wyniku)
 * bez serwera i bez wydawania pieniędzy.
 */
import { AIError, type AIErrorKind } from "../errors";
import { AI_CODE_HEADER, type AiOp, type AiResponse, type AiStatus } from "../protocol";
import { BadInput, isAiOp, readInput } from "./input";
import { callOpenAI } from "./openai";
import { buildRequest } from "./prompts";
import {
  DailyBudget,
  RateLimiter,
  clientKey,
  codeMatches,
  costUsd,
  missingConfig,
  readConfig,
} from "./guards";

/** Największa prośba, jaką przyjmujemy (zadania istniejące + odrzucone mieszczą się z zapasem). */
export const MAX_BODY_BYTES = 200_000;

export interface HandlerDeps {
  env: Record<string, string | undefined>;
  budget: DailyBudget;
  limiter: RateLimiter;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
}

const STATUS: Record<AIErrorKind, number> = {
  access: 401,
  config: 503,
  budget: 429,
  limit: 429,
  network: 502,
  format: 502,
  unknown: 500,
};

const json = (body: AiResponse<unknown>, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const fail = (e: AIError) => json({ ok: false, kind: e.kind, message: e.message }, STATUS[e.kind]);

export async function handleAiRequest(req: Request, deps: HandlerDeps): Promise<Response> {
  const config = readConfig(deps.env);

  if (!deps.limiter.allow(clientKey(req.headers), config.ratePerMinute)) {
    return fail(new AIError("limit", "Za dużo zapytań w ciągu minuty. Odczekaj chwilę i spróbuj jeszcze raz."));
  }

  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) {
    return fail(new AIError("unknown", "Prośba do AI jest za duża. Spróbuj poprosić o mniej naraz."));
  }
  let body: { op?: unknown; input?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(new AIError("unknown", "Aplikacja źle wysłała prośbę do AI. To nie Twój błąd. Spróbuj jeszcze raz."));
  }

  const missing = missingConfig(config);
  const codeOk = missing.length === 0 && codeMatches(req.headers.get(AI_CODE_HEADER), config.accessCode);

  if (body.op === "status") {
    const status: AiStatus = { ready: missing.length === 0, codeOk, model: config.model, missing };
    return json({ ok: true, result: status });
  }

  if (!isAiOp(body.op)) return fail(new AIError("unknown", "Aplikacja źle wysłała prośbę do AI. To nie Twój błąd. Spróbuj jeszcze raz."));
  const op: AiOp = body.op;
  if (missing.length) return fail(new AIError("config"));
  if (!codeOk) return fail(new AIError("access"));
  if (!deps.budget.canSpend(config.dailyLimitUsd)) return fail(new AIError("budget"));

  let input;
  try {
    input = readInput(op, body.input);
  } catch (e) {
    if (e instanceof BadInput) return fail(new AIError("unknown", "Aplikacja źle wysłała prośbę do AI. To nie Twój błąd. Spróbuj jeszcze raz."));
    throw e;
  }

  const started = Date.now();
  try {
    const { result, usage } = await callOpenAI(buildRequest(op, input), {
      apiKey: config.apiKey,
      model: config.model,
      effort: config.effort,
      fetchImpl: deps.fetchImpl,
      sleep: deps.sleep,
    });
    const cost = costUsd(config.model, usage.inputTokens, usage.outputTokens);
    deps.budget.add(cost);
    // Jedna linia w logach Vercela: bez treści, bez klucza i bez adresu.
    deps.log?.(
      `[ai] ${op} ${config.model} in=${usage.inputTokens} out=${usage.outputTokens} cost=$${cost.toFixed(5)} ` +
        `today=$${deps.budget.spentToday().toFixed(4)}/${config.dailyLimitUsd} ${Date.now() - started}ms`,
    );
    return json({ ok: true, result });
  } catch (e) {
    const err = e instanceof AIError ? e : new AIError("unknown");
    deps.log?.(`[ai] ${op} ${config.model} error=${err.kind} ${Date.now() - started}ms`);
    return fail(err);
  }
}
