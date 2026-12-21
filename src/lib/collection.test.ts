import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copyTitle, createCollection } from "./collection";

describe("copyTitle", () => {
  it("dopisuje „(kopia)” i liczy kolejne kopie", () => {
    expect(copyTitle("Unia lubelska", ["Unia lubelska"])).toBe("Unia lubelska (kopia)");
    expect(copyTitle("Unia lubelska", ["Unia lubelska", "Unia lubelska (kopia)"])).toBe("Unia lubelska (kopia 2)");
  });

  it("kopia kopii nie dokłada drugiego nawiasu", () => {
    const taken = ["Unia lubelska", "Unia lubelska (kopia)", "Unia lubelska (kopia 2)"];
    expect(copyTitle("Unia lubelska (kopia)", taken)).toBe("Unia lubelska (kopia 3)");
  });

  it("materiał bez tytułu dostaje czytelną nazwę", () => {
    expect(copyTitle("  ", [])).toBe("Bez tytułu (kopia)");
  });
});

describe("copy", () => {
  const data = new Map<string, string>();
  const read = () => JSON.parse(data.get("t.docs") ?? "{}") as Record<string, Doc>;
  interface Doc {
    id: string;
    title: string;
    createdAt: number;
    updatedAt: number;
    items: { text: string }[];
  }

  beforeEach(() => {
    data.clear();
    const localStorage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    (globalThis as { window?: unknown }).window = { localStorage, addEventListener() {}, removeEventListener() {} };
  });
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("robi osobny dokument: zmiana w kopii nie rusza oryginału", () => {
    const docs = createCollection<Doc>("t.docs", (raw) => ({ title: "", createdAt: 0, updatedAt: 0, items: [], ...raw }));
    docs.add({ id: "a", title: "Unia", createdAt: 1, updatedAt: 1, items: [{ text: "pytanie" }] });
    docs.copy("a");
    const made = Object.values(read()).find((d) => d.id !== "a")!;
    expect(made).toMatchObject({ title: "Unia (kopia)", items: [{ text: "pytanie" }] });
    expect(made.createdAt).toBeGreaterThan(1);

    docs.update(made.id, (d) => ({ ...d, items: [{ text: "inne" }] }));
    expect(read().a.items).toEqual([{ text: "pytanie" }]);
    expect(read()[made.id].items).toEqual([{ text: "inne" }]);
  });

  it("nieznany dokument niczego nie zmienia", () => {
    const docs = createCollection<Doc>("t.docs", (raw) => ({ title: "", createdAt: 0, updatedAt: 0, items: [], ...raw }));
    docs.copy("brak");
    expect(Object.keys(read())).toEqual([]);
  });
});
