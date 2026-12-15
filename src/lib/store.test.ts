import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createLocalStore, damagedKey } from "./store";

/** Najprostsze localStorage w pamięci; `full` udaje brak miejsca. */
function fakeStorage() {
  const data = new Map<string, string>();
  const storage = {
    full: false,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (storage.full) throw new DOMException("brak miejsca", "QuotaExceededError");
      data.set(k, v);
    },
    data,
  };
  return storage;
}

let storage: ReturnType<typeof fakeStorage>;

beforeEach(() => {
  storage = fakeStorage();
  (globalThis as { window?: unknown }).window = { localStorage: storage, addEventListener() {}, removeEventListener() {} };
});

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

const revive = (raw: unknown) => (Array.isArray(raw) ? (raw as string[]) : []);

describe("createLocalStore", () => {
  it("zapisuje i odczytuje wartość", () => {
    const store = createLocalStore<string[]>("t.list", [], revive);
    store.set(["a"]);
    expect(store.get()).toEqual(["a"]);
    expect(storage.data.get("t.list")).toBe('["a"]');
  });

  it("nieudany zapis nie gubi zmiany w otwartej karcie i nie rzuca błędu", () => {
    const store = createLocalStore<string[]>("t.full", [], revive);
    store.set(["stare"]);
    storage.full = true;
    expect(() => store.set(["nowe"])).not.toThrow();
    expect(store.get()).toEqual(["nowe"]);
    expect(storage.data.get("t.full")).toBe('["stare"]');
    // Gdy miejsce się znajdzie, kolejny zapis trafia do przeglądarki.
    storage.full = false;
    store.set(["nowe", "nowsze"]);
    expect(storage.data.get("t.full")).toBe('["nowe","nowsze"]');
    expect(store.get()).toEqual(["nowe", "nowsze"]);
  });

  it("uszkodzony zapis zostaje skopiowany, zanim następna zmiana go nadpisze", () => {
    storage.data.set("t.bad", "{to nie jest json");
    const store = createLocalStore<string[]>("t.bad", [], revive);
    expect(store.get()).toEqual([]);
    expect(storage.data.get(damagedKey("t.bad"))).toBe("{to nie jest json");
    store.set(["nowe"]);
    expect(storage.data.get(damagedKey("t.bad"))).toBe("{to nie jest json");
  });
});
