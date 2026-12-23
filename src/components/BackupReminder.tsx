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
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-card-sunk px-4 py-3"
      data-testid="backup-reminder"
    >
      <div className="min-w-60 flex-1">
        <h2 id="backup-reminder-heading" className="text-base font-bold">
          Zapisz kopię swoich materiałów
        </h2>
        <p className="text-sm text-muted">
          {materials} {plural(materials, "materiał jest", "materiały są", "materiałów jest")} tylko w tej przeglądarce.{" "}
          {when ? `Ostatnia kopia: ${when}.` : "Nie ma jeszcze żadnej kopii."} Plik wczytasz w Profilu, także na innym
          komputerze.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="btn" onClick={() => saveBackupFile()}>
          Zapisz kopię do pliku
        </button>
        <button type="button" className="min-h-11 text-sm text-muted underline" onClick={() => setSnoozed(new Date().toISOString())}>
          Przypomnij za tydzień
        </button>
      </div>
    </section>
  );
}
