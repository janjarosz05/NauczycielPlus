"use client";

import { createLocalStore, useLocalStore } from "./store";

interface Doc {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

/** Losowy identyfikator. Wywoływany tylko w reakcji na kliknięcie, nigdy w trakcie renderowania. */
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Tytuł kopii, którego jeszcze nie ma: „Unia lubelska (kopia)”, potem „Unia lubelska (kopia 2)”. */
export function copyTitle(title: string, taken: readonly string[]): string {
  const base = title.replace(/ \(kopia(?: \d+)?\)$/, "").trim() || "Bez tytułu";
  for (let n = 1; ; n++) {
    const next = `${base} (kopia${n > 1 ? ` ${n}` : ""})`;
    if (!taken.includes(next)) return next;
  }
}

/**
 * Zbiór dokumentów (np. klasówek albo prezentacji) zapisany w localStorage.
 * `normalize` uzupełnia brakujące pola, żeby starsze zapisy nie psuły aplikacji.
 */
export function createCollection<T extends Doc>(key: string, normalize: (raw: Partial<T> & { id: string }) => T) {
  const EMPTY: Record<string, T> = {};
  const store = createLocalStore<Record<string, T>>(key, EMPTY, (raw) => {
    if (!raw || typeof raw !== "object") return EMPTY;
    const out: Record<string, T> = {};
    for (const [id, doc] of Object.entries(raw as Record<string, Partial<T>>)) {
      if (doc && typeof doc === "object") out[id] = normalize({ ...doc, id });
    }
    return out;
  });

  return {
    /** Wszystkie dokumenty, od ostatnio zmienianego. */
    useAll(): T[] {
      const [all] = useLocalStore(store);
      return Object.values(all).sort((a, b) => b.updatedAt - a.updatedAt);
    },
    useOne(id: string): T | undefined {
      const [all] = useLocalStore(store);
      return all[id];
    },
    add(doc: T): T {
      store.update((all) => ({ ...all, [doc.id]: doc }));
      return doc;
    },
    /** Osobna kopia dokumentu, np. klasówka dla drugiej klasy. Zmiany w kopii nie ruszają oryginału. */
    copy(id: string) {
      store.update((all) => {
        const doc = all[id];
        if (!doc) return all;
        const now = Date.now();
        const title = copyTitle(doc.title, Object.values(all).map((d) => d.title));
        const made = { ...structuredClone(doc), id: newId(), title, createdAt: now, updatedAt: now };
        return { ...all, [made.id]: made };
      });
    },
    /** Zmienia dokument na podstawie jego najświeższej wersji. */
    update(id: string, fn: (doc: T) => T) {
      store.update((all) => {
        const doc = all[id];
        if (!doc) return all;
        return { ...all, [id]: { ...fn(doc), updatedAt: Date.now() } };
      });
    },
    remove(id: string) {
      store.update((all) => {
        const rest = { ...all };
        delete rest[id];
        return rest;
      });
    },
  };
}

/** Co nauczyciel powiedział o nowym materiale, zanim powstał. */
export interface MaterialStart {
  topic?: string;
  level?: string;
}
