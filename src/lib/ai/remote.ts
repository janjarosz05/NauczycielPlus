/**
 * Prawdziwe AI z punktu widzenia przeglądarki: każda prośba idzie do trasy /api/ai na serwerze
 * strony, a dopiero ona rozmawia z OpenAI. Przeglądarka nie zna klucza OpenAI; wysyła tylko
 * kod dostępu, który nauczyciel wpisał w Profilu.
 */
import { AI_ERROR_KINDS, AIError, takeDebugFailure, type AIErrorKind } from "./errors";
import { AI_CODE_HEADER, AI_ENDPOINT, toAiProfile, type AiInputs, type AiOp, type AiResults } from "./protocol";
import type { AIProvider } from "./provider";

const debugStorage = () => (typeof localStorage === "undefined" ? undefined : localStorage);

interface RemoteOptions {
  model: string;
  /** Kod dostępu z Profilu (czytany przy każdej prośbie). */
  code: () => string;
  /** Serwer odrzucił kod albo nie jest ustawiony: interfejs sprawdzi stan AI od nowa. */
  onAccessProblem?: () => void;
  fetchImpl?: typeof fetch;
}

const isKind = (v: unknown): v is AIErrorKind => AI_ERROR_KINDS.includes(v as AIErrorKind);

export function createRemoteProvider(opts: RemoteOptions): AIProvider {
  const fetchImpl = opts.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  async function call<K extends AiOp>(op: K, input: AiInputs[K]): Promise<AiResults[K]> {
    // Ten sam przełącznik awarii co w udawanym AI (errors.ts), żeby obsługę błędów dało się sprawdzić w obu trybach.
    if (takeDebugFailure(debugStorage())) throw new AIError("network");
    let res: Response;
    try {
      res = await fetchImpl(AI_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", [AI_CODE_HEADER]: opts.code() },
        body: JSON.stringify({ op, input: { ...input, profile: toAiProfile(input.profile) } }),
      });
    } catch {
      throw new AIError("network");
    }
    const body = (await res.json().catch(() => null)) as { ok?: unknown; result?: unknown; kind?: unknown; message?: unknown } | null;
    if (!body) {
      // Vercel przerywa funkcję po maxDuration i oddaje stronę błędu zamiast JSON-a.
      if (res.status === 504) throw new AIError("network", "AI myślało za długo i serwer przerwał pracę. Spróbuj poprosić o mniej naraz.");
      throw new AIError("unknown");
    }
    if (body.ok === true && body.result !== undefined) return body.result as AiResults[K];
    const kind = isKind(body.kind) ? body.kind : "unknown";
    if (kind === "access" || kind === "config") opts.onAccessProblem?.();
    throw new AIError(kind, typeof body.message === "string" && body.message ? body.message : undefined);
  }

  return {
    name: `OpenAI, model ${opts.model}`,
    mode: "real",
    proposeTasks: (input) => call("tasks", input),
    proposeOutline: (input) => call("outline", input),
    proposeSlide: (input) => call("slide", input),
    proposeStoryboard: (input) => call("storyboard", input),
    proposeScene: (input) => call("scene", input),
  };
}
