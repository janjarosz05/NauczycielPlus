import { describe, expect, it, vi } from "vitest";
import { AI_CODE_HEADER } from "../protocol";
import { codeMatches, costUsd, DailyBudget, polishDay, RateLimiter, readConfig } from "./guards";
import { handleAiRequest, MAX_BODY_BYTES } from "./handle";

const ENV = { OPENAI_API_KEY: "sk-secret-123", NP_ACCESS_CODE: "kreda-2026" };

const outlineInput = { topic: "fotosynteza", count: 2, profile: { subject: "biologia", level: "7", style: "zwiezly", taskTypes: [], notes: "" } };

const modelReply = (value: unknown) =>
  Response.json({
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(value) }] }],
    usage: { input_tokens: 1000, output_tokens: 500 },
  });

function setup(env: Record<string, string | undefined> = ENV, replies: Response[] = []) {
  const fetchImpl = vi.fn(async () => replies.shift() ?? modelReply({ items: [{ title: "Światło", goal: "g" }] }));
  const log = vi.fn();
  const deps = {
    env,
    budget: new DailyBudget(),
    limiter: new RateLimiter(),
    fetchImpl: fetchImpl as unknown as typeof fetch,
    sleep: async () => {},
    log,
  };
  const send = async (body: unknown, code?: string, ip = "1.2.3.4") => {
    const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": `${ip}, 10.0.0.1` };
    if (code !== undefined) headers[AI_CODE_HEADER] = code;
    const res = await handleAiRequest(
      new Request("http://localhost/api/ai", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }),
      deps,
    );
    return { status: res.status, body: await res.json(), cache: res.headers.get("cache-control") };
  };
  return { deps, fetchImpl, log, send };
}

describe("trasa /api/ai: stan", () => {
  it("bez ustawień mówi, czego brakuje, i nie zdradza żadnej wartości", async () => {
    const { send, fetchImpl } = setup({});
    const r = await send({ op: "status" });
    expect(r.body).toEqual({
      ok: true,
      result: { ready: false, codeOk: false, model: "gpt-6-luna", missing: ["klucz OpenAI (zmienna OPENAI_API_KEY)", "kod dostępu (zmienna NP_ACCESS_CODE)"] },
    });
    expect(r.cache).toBe("no-store");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sprawdza kod dostępu", async () => {
    const { send } = setup();
    expect((await send({ op: "status" }, "kreda-2026")).body.result).toMatchObject({ ready: true, codeOk: true });
    expect((await send({ op: "status" }, " kreda-2026 ")).body.result.codeOk).toBe(true);
    expect((await send({ op: "status" }, "kreda")).body.result.codeOk).toBe(false);
    expect((await send({ op: "status" })).body.result.codeOk).toBe(false);
  });

  it("przyjmuje klucz także pod nazwą małymi literami", async () => {
    const { send } = setup({ openai_api_key: "sk-x", NP_ACCESS_CODE: "k" });
    expect((await send({ op: "status" }, "k")).body.result).toMatchObject({ ready: true, codeOk: true, missing: [] });
  });
});

describe("trasa /api/ai: prośby", () => {
  it("dobry kod: woła OpenAI, oddaje sprawdzony wynik i liczy koszt", async () => {
    const { send, deps, log, fetchImpl } = setup();
    const r = await send({ op: "outline", input: outlineInput }, "kreda-2026");
    expect(r).toMatchObject({ status: 200, body: { ok: true, result: [{ title: "Światło", goal: "g" }] } });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    // 1000 tokenów wejścia i 500 wyjścia w gpt-6-luna: 0,0001 + 0,00025 USD.
    expect(deps.budget.spentToday()).toBeCloseTo(0.00035, 8);
    const line = String(log.mock.calls[0][0]);
    expect(line).toContain("[ai] outline gpt-6-luna in=1000 out=500");
    expect(line).not.toContain("sk-secret");
    expect(line).not.toContain("fotosynteza");
  });

  it("bez kodu albo ze złym kodem: 401 i zero wydatków", async () => {
    const { send, fetchImpl } = setup();
    expect(await send({ op: "outline", input: outlineInput })).toMatchObject({ status: 401, body: { ok: false, kind: "access" } });
    expect(await send({ op: "outline", input: outlineInput }, "zly")).toMatchObject({ status: 401, body: { kind: "access" } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("bez ustawień na serwerze: 503, nawet z jakimkolwiek kodem", async () => {
    const { send, fetchImpl } = setup({ OPENAI_API_KEY: "sk" });
    expect(await send({ op: "outline", input: outlineInput }, "")).toMatchObject({ status: 503, body: { kind: "config" } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("dzienny limit wydatków: po jego przekroczeniu nie woła OpenAI", async () => {
    const { send, deps, fetchImpl } = setup({ ...ENV, NP_DAILY_LIMIT_USD: "0.5" });
    deps.budget.add(0.5);
    expect(await send({ op: "outline", input: outlineInput }, "kreda-2026")).toMatchObject({ status: 429, body: { kind: "budget" } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("limit zapytań na minutę z jednego adresu", async () => {
    const { send } = setup({ ...ENV, NP_RATE_PER_MINUTE: "2" });
    expect((await send({ op: "status" })).status).toBe(200);
    expect((await send({ op: "status" })).status).toBe(200);
    expect(await send({ op: "status" })).toMatchObject({ status: 429, body: { kind: "limit" } });
    expect((await send({ op: "status" }, undefined, "5.6.7.8")).status).toBe(200);
  });

  it("zła prośba: komunikat zamiast wyjątku", async () => {
    const { send, fetchImpl } = setup();
    expect(await send("{to nie json", "kreda-2026")).toMatchObject({ status: 500, body: { ok: false, kind: "unknown" } });
    expect(await send({ op: "hack" }, "kreda-2026")).toMatchObject({ status: 500, body: { kind: "unknown" } });
    expect(await send({ op: "slide", input: { topic: "x" } }, "kreda-2026")).toMatchObject({ status: 500, body: { kind: "unknown" } });
    expect(await send("x".repeat(MAX_BODY_BYTES + 1), "kreda-2026")).toMatchObject({ status: 500 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("błąd OpenAI dochodzi do nauczyciela jako komunikat po polsku", async () => {
    const { send } = setup(ENV, [Response.json({ error: { code: "insufficient_quota" } }, { status: 429 })]);
    const r = await send({ op: "outline", input: outlineInput }, "kreda-2026");
    expect(r).toMatchObject({ status: 429, body: { ok: false, kind: "budget", message: expect.stringContaining("skończyły się środki") } });
  });
});

describe("zabezpieczenia", () => {
  it("konfiguracja: wartości domyślne i wyłączenie reasoning", () => {
    expect(readConfig({})).toMatchObject({ model: "gpt-6-luna", effort: "low", dailyLimitUsd: 2, ratePerMinute: 60 });
    expect(readConfig({ OPENAI_EFFORT: "none", NP_DAILY_LIMIT_USD: "1,5", OPENAI_MODEL: " gpt-6.1-terra " })).toMatchObject({
      effort: "",
      dailyLimitUsd: 1.5,
      model: "gpt-6.1-terra",
    });
    expect(readConfig({ NP_DAILY_LIMIT_USD: "-3" }).dailyLimitUsd).toBe(2);
  });

  it("kod: pusty nigdy nie pasuje", () => {
    expect(codeMatches("", "")).toBe(false);
    expect(codeMatches("a", "")).toBe(false);
    expect(codeMatches("abc", "abc")).toBe(true);
  });

  it("koszt: znane ceny, a nieznany model liczony drogo", () => {
    expect(costUsd("gpt-6-luna", 1_000_000, 1_000_000)).toBeCloseTo(0.6);
    expect(costUsd("gpt-6.1-terra", 1_000_000, 0)).toBeCloseTo(1);
    expect(costUsd("cos-nowego", 1_000_000, 0)).toBeGreaterThan(1);
  });

  it("dzienny limit zeruje się o północy w Polsce, nie w UTC", () => {
    let now = Date.UTC(2026, 11, 14, 22, 30); // 23:30 w Warszawie
    const budget = new DailyBudget(() => now);
    budget.add(1);
    expect(polishDay(now)).toBe("2026-12-14");
    now = Date.UTC(2026, 11, 14, 23, 30); // 00:30 następnego dnia w Warszawie
    expect(polishDay(now)).toBe("2026-12-15");
    expect(budget.spentToday()).toBe(0);
  });

  it("limit zapytań: okno przesuwne jednej minuty", () => {
    let now = 0;
    const limiter = new RateLimiter(() => now);
    expect(limiter.allow("a", 1)).toBe(true);
    expect(limiter.allow("a", 1)).toBe(false);
    now = 60_001;
    expect(limiter.allow("a", 1)).toBe(true);
  });
});
