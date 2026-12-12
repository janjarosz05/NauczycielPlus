import { describe, expect, it } from "vitest";
import { AIError, DEBUG_FAIL_KEY, aiErrorMessage, takeDebugFailure } from "./errors";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("aiErrorMessage", () => {
  it("pokazuje komunikat błędu AI", () => {
    expect(aiErrorMessage(new AIError("network"))).toContain("Brak połączenia z AI");
    expect(aiErrorMessage(new AIError("limit"))).toContain("za dużo zapytań");
    expect(aiErrorMessage(new AIError("format"))).toContain("złym formacie");
  });

  it("nie pokazuje technicznych szczegółów innych błędów", () => {
    const msg = aiErrorMessage(new TypeError("Cannot read properties of undefined (reading 'map')"));
    expect(msg).toBe("AI nie odpowiedziało. Twoja praca jest zapisana, spróbuj jeszcze raz.");
  });
});

describe("takeDebugFailure", () => {
  it("bez ustawienia nic nie psuje", () => {
    expect(takeDebugFailure(undefined)).toBe(false);
    expect(takeDebugFailure(memoryStorage())).toBe(false);
    expect(takeDebugFailure(memoryStorage({ [DEBUG_FAIL_KEY]: "abc" }))).toBe(false);
  });

  it("oblewa dokładnie tyle zapytań, ile ustawiono, i potem sprząta", () => {
    const s = memoryStorage({ [DEBUG_FAIL_KEY]: "2" });
    expect(takeDebugFailure(s)).toBe(true);
    expect(s.getItem(DEBUG_FAIL_KEY)).toBe("1");
    expect(takeDebugFailure(s)).toBe(true);
    expect(s.data.has(DEBUG_FAIL_KEY)).toBe(false);
    expect(takeDebugFailure(s)).toBe(false);
  });
});
