import { describe, expect, it, vi } from "vitest";
import type { TeacherProfile } from "../types";
import { AIError } from "./errors";
import { AI_CODE_HEADER, AI_ENDPOINT } from "./protocol";
import { createRemoteProvider } from "./remote";

const profile = {
  name: "Pani Anna",
  subject: "historia",
  level: "1 LO",
  style: "przystepny",
  taskTypes: ["otwarte"],
  notes: "",
  gradeScale: [],
  theme: "szalwia",
  ownThemes: [],
  sheetStyle: "klasyczny",
} as unknown as TeacherProfile;

function setup(reply: Response | Error) {
  const fetchImpl = vi.fn(async () => {
    if (reply instanceof Error) throw reply;
    return reply;
  });
  const onAccessProblem = vi.fn();
  const provider = createRemoteProvider({ model: "gpt-6-luna", code: () => "kod-1", onAccessProblem, fetchImpl: fetchImpl as unknown as typeof fetch });
  return { fetchImpl, onAccessProblem, provider };
}

describe("prawdziwe AI w przeglądarce", () => {
  it("wysyła prośbę z kodem dostępu i bez imienia nauczyciela", async () => {
    const { provider, fetchImpl } = setup(Response.json({ ok: true, result: [{ title: "A", goal: "a" }] }));
    expect(provider.mode).toBe("real");
    expect(await provider.proposeOutline({ topic: "rozbiory", count: 1, profile })).toEqual([{ title: "A", goal: "a" }]);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(AI_ENDPOINT);
    expect((init.headers as Record<string, string>)[AI_CODE_HEADER]).toBe("kod-1");
    const body = JSON.parse(init.body as string);
    expect(body.op).toBe("outline");
    expect(body.input.profile).toEqual({ subject: "historia", level: "1 LO", style: "przystepny", taskTypes: ["otwarte"], notes: "" });
    expect(init.body).not.toContain("Pani Anna");
  });

  it("błąd z serwera: ten sam rodzaj i komunikat", async () => {
    const { provider } = setup(Response.json({ ok: false, kind: "budget", message: "Limit na dziś." }, { status: 429 }));
    const err = await provider.proposeOutline({ topic: "t", count: 1, profile }).catch((e) => e);
    expect(err).toBeInstanceOf(AIError);
    expect(err).toMatchObject({ kind: "budget", message: "Limit na dziś." });
  });

  it("zły kod: prosi interfejs o ponowne sprawdzenie stanu AI", async () => {
    const { provider, onAccessProblem } = setup(Response.json({ ok: false, kind: "access", message: "Zły kod." }, { status: 401 }));
    await expect(provider.proposeStoryboard({ topic: "t", count: 2, profile })).rejects.toMatchObject({ kind: "access" });
    expect(onAccessProblem).toHaveBeenCalledTimes(1);
  });

  it("brak sieci, przerwana funkcja i dziwna odpowiedź", async () => {
    await expect(setup(new TypeError("Failed to fetch")).provider.proposeOutline({ topic: "t", count: 1, profile })).rejects.toMatchObject({
      kind: "network",
    });
    await expect(
      setup(new Response("<html>FUNCTION_INVOCATION_TIMEOUT</html>", { status: 504 })).provider.proposeOutline({ topic: "t", count: 1, profile }),
    ).rejects.toMatchObject({ kind: "network", message: expect.stringContaining("za długo") });
    await expect(setup(Response.json({ ok: false, kind: "???" })).provider.proposeOutline({ topic: "t", count: 1, profile })).rejects.toMatchObject({
      kind: "unknown",
    });
  });
});
