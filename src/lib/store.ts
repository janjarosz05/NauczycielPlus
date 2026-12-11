"use client";

import { useSyncExternalStore } from "react";

/** Mały magazyn w localStorage. Dane zostają w przeglądarce nauczyciela. */
export function createLocalStore<T>(key: string, fallback: T) {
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
        cachedValue = { ...fallback, ...JSON.parse(raw) };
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

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => e.key === key && listener();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  return { get, set, subscribe, fallback };
}

export function useLocalStore<T>(store: ReturnType<typeof createLocalStore<T>>) {
  const value = useSyncExternalStore(store.subscribe, store.get, () => store.fallback);
  return [value, store.set] as const;
}
