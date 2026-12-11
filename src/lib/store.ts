"use client";

import { useSyncExternalStore } from "react";

/**
 * Mały magazyn w localStorage. Dane zostają w przeglądarce nauczyciela.
 * `revive` zamienia surowy JSON na poprawną wartość (np. uzupełnia brakujące pola).
 */
export function createLocalStore<T>(key: string, fallback: T, revive: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedValue: T = fallback;

  function get(): T {
    if (typeof window === "undefined") return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cachedValue = revive(JSON.parse(raw));
      } catch {
        cachedValue = fallback;
      }
    }
    return cachedValue;
  }

  function set(value: T) {
    window.localStorage.setItem(key, JSON.stringify(value));
    listeners.forEach((l) => l());
  }

  /** Zmiana na podstawie najświeższej wartości (bez ryzyka nadpisania starszym stanem). */
  function update(fn: (current: T) => T) {
    set(fn(get()));
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => e.key === key && listener();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  return { get, set, update, subscribe, fallback };
}

export type LocalStore<T> = ReturnType<typeof createLocalStore<T>>;

export function useLocalStore<T>(store: LocalStore<T>) {
  const value = useSyncExternalStore(store.subscribe, store.get, () => store.fallback);
  return [value, store.set] as const;
}

const noopSubscribe = () => () => {};

/** false podczas renderowania na serwerze, true w przeglądarce (po wczytaniu danych). */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
