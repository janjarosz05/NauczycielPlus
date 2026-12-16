import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeacherProfile } from "../types";

/**
 * Stan AI w przeglądarce: odmowa serwera z powodu limitu zapytań to nie brak internetu.
 * Moduł trzyma stan w zmiennych, więc każdy test ładuje go od nowa.
 */
const READY = { ok: true, result: { ready: true, codeOk: false, model: "gpt-6-luna", missing: [] } };
const NO_AI = { ok: true, result: { ready: false, codeOk: false, model: "gpt-6-luna", missing: ["NP_ACCESS_CODE"] } };
const LIMIT = { ok: false, kind: "limit", message: "Za dużo zapytań w ciągu minuty. Odczekaj chwilę i spróbuj jeszcze raz." };

const profile = { subject: "historia", level: "1 LO", style: "przystepny", taskTypes: ["otwarte"], notes: "" } as unknown as TeacherProfile;

function serverSays(...replies: { body: unknown; status?: number }[]) {
  const fetchMock = vi.fn(async () => {
    const next = replies.length > 1 ? replies.shift()! : replies[0];
    return Response.json(next.body, { status: next.status ?? 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe("stan AI w przeglądarce", () => {
  it("limit zapytań przy tym samym kodzie zostawia poprzedni stan", async () => {
    serverSays({ body: READY }, { body: LIMIT, status: 429 });
    const s = await import("./status");
    await s.refreshAiStatus();
    expect(s.getAiState().mode).toBe("needs-code");
    await s.refreshAiStatus();
    expect(s.getAiState().mode).toBe("needs-code");
  });

  it("limit przy pierwszym pytaniu: komunikat serwera, nie „brak internetu”", async () => {
    serverSays({ body: LIMIT, status: 429 });
    const s = await import("./status");
    await s.refreshAiStatus();
    expect(s.getAiState()).toMatchObject({ mode: "offline", error: { kind: "limit" } });
    await expect(s.autoProvider.proposeTasks({ topic: "unia lubelska", count: 1, types: ["otwarte"], profile })).rejects.toMatchObject({
      kind: "limit",
      message: LIMIT.message,
    });
  });

  it("bez sieci: komunikat o połączeniu", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const s = await import("./status");
    await s.refreshAiStatus();
    expect(s.getAiState()).toEqual({ mode: "offline", status: null });
    await expect(s.autoProvider.proposeTasks({ topic: "unia lubelska", count: 1, types: ["otwarte"], profile })).rejects.toMatchObject({
      kind: "network",
      message: s.OFFLINE_MESSAGE,
    });
  });

  it("serwer bez AI: szablony trybu próbnego, oznaczone jako szablony", async () => {
    serverSays({ body: NO_AI });
    const s = await import("./status");
    const drafts = await s.autoProvider.proposeTasks({ topic: "unia lubelska", count: 2, types: ["otwarte"], profile });
    expect(drafts.length).toBeGreaterThan(0);
    expect(drafts.every((d) => d.sample)).toBe(true);
  });
});
