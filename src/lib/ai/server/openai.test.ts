import { describe, expect, it, vi } from "vitest";
import { AIError } from "../errors";
import { backoffMs, callOpenAI, OPENAI_URL } from "./openai";
import type { AiRequestSpec } from "./prompts";

const spec: AiRequestSpec<{ n: number }> = {
  name: "test",
  schema: { type: "object", additionalProperties: false, required: ["n"], properties: { n: { type: "integer" } } },
  instructions: "zasady",
  input: "dane",
  maxOutputTokens: 1000,
  parse: (v) => ({ n: Number((v as { n: unknown }).n) }),
};

const ok = (text: string, usage = { input_tokens: 100, output_tokens: 20 }) =>
  Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text }] }], usage });
const err = (status: number, error: object, headers: Record<string, string> = {}) => Response.json({ error }, { status, headers });

function setup(...responses: (Response | Error)[]) {
  const fetchImpl = vi.fn(async () => {
    const r = responses.shift();
    if (!r) throw new Error("brak odpowiedzi w teście");
    if (r instanceof Error) throw r;
    return r;
  });
  const sleep = vi.fn(async () => {});
  const opts = { apiKey: "sk-test", model: "gpt-6-luna", effort: "low", fetchImpl: fetchImpl as unknown as typeof fetch, sleep };
  return { fetchImpl, sleep, opts };
}

const sentBody = (f: ReturnType<typeof vi.fn>, call = 0) => JSON.parse((f.mock.calls[call] as unknown as [string, RequestInit])[1].body as string);

describe("callOpenAI", () => {
  it("wysyła format JSON Schema w trybie ścisłym, bez zapisu po stronie OpenAI", async () => {
    const { fetchImpl, opts } = setup(ok('{"n": 7}'));
    const out = await callOpenAI(spec, opts);
    expect(out).toEqual({ result: { n: 7 }, usage: { inputTokens: 100, outputTokens: 20 } });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(OPENAI_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
    expect(sentBody(fetchImpl)).toMatchObject({
      model: "gpt-6-luna",
      instructions: "zasady",
      input: "dane",
      store: false,
      max_output_tokens: 1000,
      reasoning: { effort: "low" },
      text: { format: { type: "json_schema", name: "test", strict: true } },
    });
  });

  it("bez wysiłku rozumowania nie wysyła tego ustawienia", async () => {
    const { fetchImpl, opts } = setup(ok('{"n": 1}'));
    await callOpenAI(spec, { ...opts, effort: "" });
    expect(sentBody(fetchImpl).reasoning).toBeUndefined();
  });

  it("chwilowy limit zapytań: czeka (co najmniej Retry-After) i ponawia", async () => {
    const { fetchImpl, sleep, opts } = setup(err(429, { code: "rate_limit_exceeded" }, { "retry-after": "3" }), ok('{"n": 2}'));
    expect((await callOpenAI(spec, opts)).result).toEqual({ n: 2 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(3000);
  });

  it("przeciążenie bez końca: po trzech próbach komunikat po polsku", async () => {
    const { fetchImpl, opts } = setup(err(503, {}), err(503, {}), err(503, {}));
    await expect(callOpenAI(spec, opts)).rejects.toMatchObject({ kind: "network", message: expect.stringContaining("Serwery OpenAI") });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it.each(["insufficient_quota", "project_spend_limit_exceeded", "api_key_spend_limit_exceeded"])(
    "429 %s to koniec pieniędzy: bez ponawiania",
    async (code) => {
      const { fetchImpl, opts } = setup(err(429, { code }));
      await expect(callOpenAI(spec, opts)).rejects.toMatchObject({ kind: "budget" });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    },
  );

  it("zły klucz i zły model to błąd ustawień serwera", async () => {
    await expect(callOpenAI(spec, setup(err(401, { code: "invalid_api_key" })).opts)).rejects.toMatchObject({ kind: "config" });
    await expect(callOpenAI(spec, setup(err(404, { code: "model_not_found" })).opts)).rejects.toMatchObject({
      kind: "config",
      message: expect.stringContaining("gpt-6-luna"),
    });
  });

  it("model bez ustawienia reasoning: raz próbuje bez niego", async () => {
    const { fetchImpl, opts } = setup(err(400, { param: "reasoning.effort", message: "Unsupported parameter" }), ok('{"n": 3}'));
    expect((await callOpenAI(spec, opts)).result).toEqual({ n: 3 });
    expect(sentBody(fetchImpl, 1).reasoning).toBeUndefined();
  });

  it("ucięta odpowiedź, odmowa i pusty wynik to błędy formatu z wyjaśnieniem", async () => {
    const cut = Response.json({ status: "incomplete", incomplete_details: { reason: "max_output_tokens" } });
    await expect(callOpenAI(spec, setup(cut).opts)).rejects.toMatchObject({ kind: "format", message: expect.stringContaining("ucięła") });
    const refusal = Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "nie mogę" }] }] });
    await expect(callOpenAI(spec, setup(refusal).opts)).rejects.toMatchObject({ kind: "format", message: expect.stringContaining("nie mogę") });
    const empty = Response.json({ status: "completed", output: [] });
    await expect(callOpenAI(spec, setup(empty).opts)).rejects.toBeInstanceOf(AIError);
  });

  it("niepoprawny JSON: jedna cicha powtórka, potem błąd formatu; zużycie liczy obie próby", async () => {
    const twice = setup(ok("{n:"), ok('{"n": 4}'));
    expect(await callOpenAI(spec, twice.opts)).toEqual({ result: { n: 4 }, usage: { inputTokens: 200, outputTokens: 40 } });
    await expect(callOpenAI(spec, setup(ok("{n:"), ok("{n:")).opts)).rejects.toMatchObject({ kind: "format" });
  });

  it("brak połączenia: ponawia, a potem mówi, że to sieć", async () => {
    const { fetchImpl, opts } = setup(new TypeError("fetch failed"), new TypeError("fetch failed"), new TypeError("fetch failed"));
    await expect(callOpenAI(spec, opts)).rejects.toMatchObject({ kind: "network" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("gdy kończy się czas trasy, nie ponawia, tylko od razu mówi, co się stało", async () => {
    const { fetchImpl, opts } = setup(err(503, {}), ok('{"n": 1}'));
    await expect(callOpenAI(spec, { ...opts, deadlineMs: 10_000 })).rejects.toMatchObject({ kind: "network" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("odstęp rośnie, Retry-After jest minimum, a górna granica to 10 s", () => {
    expect([1, 2, 3].map((a) => backoffMs(a, null))).toEqual([1000, 2000, 4000]);
    expect(backoffMs(1, "5")).toBe(5000);
    expect(backoffMs(1, "600")).toBe(10_000);
  });
});
