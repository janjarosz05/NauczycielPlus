"use client";

/**
 * Kopia zapasowa do pliku, wspólna dla Profilu i przypomnienia na stronie startowej:
 * zapis pliku, data ostatniej kopii i prośba do przeglądarki o trwałe przechowywanie danych.
 */
import { makeBackup, backupFileName, type Backup } from "./backup";
import { saveBlob } from "./export/save";
import { createLocalStore } from "./store";

const isoOrEmpty = (raw: unknown) => (typeof raw === "string" ? raw : "");

/** Kiedy ostatnio zapisano kopię w tej przeglądarce (ISO). */
export const lastBackupStore = createLocalStore<string>("np.lastBackup", "", isoOrEmpty);

/** Kiedy nauczyciel kliknął „Przypomnij za tydzień” (ISO). */
export const backupSnoozeStore = createLocalStore<string>("np.backupSnooze", "", isoOrEmpty);

/** Zapisuje wszystkie dane tej przeglądarki do pliku JSON i zapamiętuje datę kopii. */
export function saveBackupFile(now = new Date()): Backup {
  const backup = makeBackup(window.localStorage, now);
  saveBlob(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }), backupFileName(now));
  lastBackupStore.set(now.toISOString());
  return backup;
}

const PERSIST_ASKED = "np.persistAsked";

/**
 * Prosi przeglądarkę, żeby nie kasowała danych tej strony przy porządkach (navigator.storage.persist).
 * Raz na przeglądarkę, dopiero gdy jest co chronić. Chrome i Edge decydują same, bez okienka; Firefox
 * może zapytać nauczyciela. Safari może i tak skasować dane po tygodniu bez wejścia na stronę,
 * dlatego obok jest przypomnienie o kopii do pliku.
 */
export async function askPersistentStorage(): Promise<void> {
  try {
    if (localStorage.getItem(PERSIST_ASKED) !== null) return;
    localStorage.setItem(PERSIST_ASKED, new Date().toISOString());
    const storage = navigator.storage;
    if (!storage?.persist || (await storage.persisted?.())) return;
    await storage.persist();
  } catch {
    // Brak wsparcia albo odmowa: zostaje przypomnienie o kopii.
  }
}
