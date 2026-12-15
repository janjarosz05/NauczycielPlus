"use client";

import { useSyncExternalStore } from "react";

/**
 * Nieudane zapisy w tej przeglądarce (np. brak miejsca, zablokowany zapis). Interfejs pokazuje wtedy
 * komunikat, bo zmiana żyje już tylko w otwartej karcie (components/SaveProblem.tsx).
 */
const failedKeys = new Set<string>();
let saveFailed = false;
const saveListeners = new Set<() => void>();

function markSave(key: string, ok: boolean) {
  if (ok) failedKeys.delete(key);
  else failedKeys.add(key);
  const next = failedKeys.size > 0;
  if (saveFailed === next) return;
  saveFailed = next;
  saveListeners.forEach((l) => l());
}

/** Czy ostatni zapis w localStorage się nie udał. */
export function useSaveFailed() {
  return useSyncExternalStore(
    (l) => {
      saveListeners.add(l);
      return () => saveListeners.delete(l);
    },
    () => saveFailed,
    () => false,
  );
}

/** Klucz, pod którym zostaje kopia zapisu, którego nie dało się odczytać (zamiast zniknąć przy następnej zmianie). */
export const damagedKey = (key: string) => `${key}.uszkodzone`;

/**
 * Mały magazyn w localStorage. Dane zostają w przeglądarce nauczyciela.
 * `revive` zamienia surowy JSON na poprawną wartość (np. uzupełnia brakujące pola).
 *
 * Dwie siatki bezpieczeństwa:
 * - zapis, który się nie udał, zostaje w pamięci karty (praca nie znika z ekranu), a interfejs mówi o problemie;
 * - zapis, którego nie da się odczytać, zostaje skopiowany pod `damagedKey`, zanim następna zmiana go nadpisze.
 */
export function createLocalStore<T>(key: string, fallback: T, revive: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedValue: T = fallback;
  /** Wartość, której nie udało się zapisać: pokazujemy ją, dopóki kolejny zapis się nie uda. */
  let unsaved: { value: T } | null = null;

  function keepDamaged(raw: string) {
    try {
      if (window.localStorage.getItem(damagedKey(key)) === null) window.localStorage.setItem(damagedKey(key), raw);
    } catch {
      // Brak miejsca na kopię: nic więcej nie zrobimy, a dane i tak nie dały się odczytać.
    }
  }

  function get(): T {
    if (typeof window === "undefined") return fallback;
    if (unsaved) return unsaved.value;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cachedValue = revive(JSON.parse(raw));
      } catch {
        keepDamaged(raw);
        cachedValue = fallback;
      }
    }
    return cachedValue;
  }

  function set(value: T) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      unsaved = null;
      markSave(key, true);
    } catch {
      unsaved = { value };
      markSave(key, false);
    }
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
