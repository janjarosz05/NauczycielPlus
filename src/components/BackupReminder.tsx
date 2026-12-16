"use client";

import { useEffect, useState } from "react";
import { backupReminderDue, daysAgo } from "@/lib/backup";
import { askPersistentStorage, backupSnoozeStore, lastBackupStore, saveBackupFile } from "@/lib/backupFile";
import { plural } from "@/lib/pl";
import { useLocalStore } from "@/lib/store";

/**
 * Raz w tygodniu, gdy są materiały: krótka prośba o kopię do pliku. Klasówki żyją tylko w tej przeglądarce,
 * a jej wyczyszczenie, nowy komputer albo Safari po tygodniu przerwy kasują je bez ostrzeżenia.
 */
export function BackupReminder({ materials }: { materials: number }) {
  const [lastBackup] = useLocalStore(lastBackupStore);
  const [snoozed, setSnoozed] = useLocalStore(backupSnoozeStore);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (materials > 0) void askPersistentStorage();
  }, [materials]);

  if (!backupReminderDue(now, materials, lastBackup, snoozed)) return null;
  const when = daysAgo(lastBackup, now);

  return (
    <section
      aria-labelledby="backup-reminder-heading"
      className="flex max-w-3xl flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4"
      data-testid="backup-reminder"
    >
      <div className="min-w-60 flex-1 space-y-1">
        <h2 id="backup-reminder-heading" className="font-bold">
          Zapisz kopię swoich materiałów
        </h2>
        <p className="text-sm text-muted">
          {materials} {plural(materials, "materiał jest", "materiały są", "materiałów jest")} tylko w tej przeglądarce.{" "}
          {when ? `Ostatnia kopia: ${when}.` : "Nie ma jeszcze żadnej kopii."} Plik zachowaj np. na pendrivie albo w
          poczcie; wczytasz go w Profilu, także na innym komputerze.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={() => saveBackupFile()}>
          Zapisz kopię do pliku
        </button>
        <button type="button" className="text-sm text-muted underline" onClick={() => setSnoozed(new Date().toISOString())}>
          Przypomnij za tydzień
        </button>
      </div>
    </section>
  );
}
