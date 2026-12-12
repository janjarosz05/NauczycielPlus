"use client";

import { useRef, useState } from "react";
import {
  backupFileName,
  COLLECTIONS,
  countDocs,
  describeCounts,
  makeBackup,
  mergeBackups,
  parseBackup,
  planImport,
  replaceWith,
  writeBackup,
  type Backup,
  type CollectionName,
  type ImportPlan,
} from "@/lib/backup";
import { useExams } from "@/lib/exams/store";
import { saveBlob } from "@/lib/export/save";
import { plural } from "@/lib/pl";
import { usePresentations } from "@/lib/presentations/store";
import { createLocalStore, useLocalStore } from "@/lib/store";
import { useVideos } from "@/lib/videos/store";

/** Kiedy ostatnio zapisano kopię w tej przeglądarce (ISO). */
const lastBackupStore = createLocalStore<string>("np.lastBackup", "", (raw) => (typeof raw === "string" ? raw : ""));

interface Pending {
  name: string;
  backup: Backup;
  skipped: number;
  plan: ImportPlan;
}

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pl-PL", { dateStyle: "long", timeStyle: "short" });
};

const withProfile = (b: Backup) => `${describeCounts(countDocs(b))}${b.profile ? " i profil" : ""}`;

/** Zapis wszystkich danych do pliku i wczytanie ich z pliku, zawsze po decyzji nauczyciela. */
export function BackupPanel() {
  const [lastBackup, setLastBackup] = useLocalStore(lastBackupStore);
  const counts = { exams: useExams().length, presentations: usePresentations().length, videos: useVideos().length };
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  function exportBackup() {
    const now = new Date();
    const backup = makeBackup(window.localStorage, now);
    saveBlob(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }), backupFileName(now));
    setLastBackup(now.toISOString());
    setError("");
    setPending(null);
    setDone(`Zapisano kopię: ${withProfile(backup)}.`);
  }

  async function readFile(file: File | undefined) {
    setError("");
    setDone("");
    setPending(null);
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    const current = makeBackup(window.localStorage, new Date());
    setPending({ name: file.name, backup: parsed.backup, skipped: parsed.skipped, plan: planImport(current, parsed.backup) });
  }

  function apply(mode: "merge" | "replace") {
    if (!pending) return;
    const current = makeBackup(window.localStorage, new Date());
    const next = mode === "merge" ? mergeBackups(current, pending.backup) : replaceWith(current, pending.backup);
    // Widoki słuchają zdarzenia „storage”, więc odświeżą się bez przeładowania strony.
    for (const key of writeBackup(window.localStorage, next)) window.dispatchEvent(new StorageEvent("storage", { key }));
    setDone(
      mode === "merge"
        ? `Dołączono kopię z pliku ${pending.name}.`
        : `Dane w tej przeglądarce zastąpiono kopią z pliku ${pending.name}.`,
    );
    setPending(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  const total = counts.exams + counts.presentations + counts.videos;
  return (
    <section
      className="space-y-3 rounded-lg border border-border bg-card p-4"
      aria-labelledby="backup-heading"
      data-testid="backup-panel"
    >
      <h2 id="backup-heading" className="font-semibold">
        Kopia zapasowa
      </h2>
      <p className="text-sm text-muted">
        Wszystko, co tu tworzysz, jest zapisane tylko w tej przeglądarce. Wyczyszczenie danych przeglądarki skasuje Twoją
        pracę. Zapisz kopię do pliku i wczytaj ją tutaj albo na innym komputerze.
      </p>
      <p className="text-sm" data-testid="backup-status">
        {total > 0 ? `W tej przeglądarce: ${describeCounts(counts)}.` : "W tej przeglądarce nie ma jeszcze klasówek, prezentacji ani filmików."}{" "}
        {lastBackup ? `Ostatnia kopia: ${formatDate(lastBackup)}.` : "Nie zapisano jeszcze żadnej kopii."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={exportBackup}>
          Zapisz kopię do pliku
        </button>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
          Wczytaj kopię z pliku…
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label="Plik kopii"
          onChange={(e) => readFile(e.target.files?.[0])}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {done && <p className="text-sm text-accent">{done}</p>}
      {pending && (
        <PlanView
          pending={pending}
          onMerge={() => apply("merge")}
          onReplace={() => apply("replace")}
          onCancel={() => {
            setPending(null);
            if (fileInput.current) fileInput.current.value = "";
          }}
        />
      )}
    </section>
  );
}

function PlanView({
  pending,
  onMerge,
  onReplace,
  onCancel,
}: {
  pending: Pending;
  onMerge: () => void;
  onReplace: () => void;
  onCancel: () => void;
}) {
  const { plan, backup, skipped, name } = pending;
  const [confirmReplace, setConfirmReplace] = useState(false);
  const pick = (key: "added" | "updated" | "kept") =>
    Object.fromEntries(COLLECTIONS.map((c) => [c, plan.merge[c][key]])) as Record<CollectionName, number>;
  const lines = [
    ["Nowe", pick("added")],
    ["Nowsze wersje z pliku zastąpią Twoje", pick("updated")],
    ["Bez zmian, bo masz tę samą albo nowszą wersję", pick("kept")],
  ] as const;
  const lost = describeCounts(plan.lostOnReplace);
  const created = formatDate(backup.createdAt);

  return (
    <div className="space-y-3 rounded-md border border-accent p-3 text-sm" data-testid="import-plan">
      <p className="font-medium">
        Plik {name}: {withProfile(backup)}
        {created && `, kopia z ${created}`}.
      </p>
      {skipped > 0 && (
        <p className="text-amber-700">
          Pominę {skipped} {plural(skipped, "uszkodzony dokument", "uszkodzone dokumenty", "uszkodzonych dokumentów")}.
        </p>
      )}
      <div>
        <p className="font-medium">Dołączenie do Twoich danych (nic nie zniknie):</p>
        <ul className="list-disc pl-5">
          {lines
            .filter(([, c]) => COLLECTIONS.some((k) => c[k] > 0))
            .map(([label, c]) => (
              <li key={label}>
                {label}: {describeCounts(c)}
              </li>
            ))}
          {plan.profileOnMerge === "keep" && <li>Profil: zostaje Twój.</li>}
          {plan.profileOnMerge === "take" && <li>Profil: z pliku, bo Twój jest pusty.</li>}
        </ul>
      </div>
      <p>
        Zastąpienie: w tej przeglądarce zostanie dokładnie to, co w pliku.
        {lost !== "nic" && ` Zniknie: ${lost}.`}
      </p>
      <div className="flex flex-wrap gap-2">
        {confirmReplace ? (
          <>
            <button type="button" className="btn-primary" onClick={onReplace}>
              Tak, zastąp{lost !== "nic" ? ` (zniknie: ${lost})` : ""}
            </button>
            <button type="button" className="btn" onClick={() => setConfirmReplace(false)}>
              Nie zastępuj
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn-primary" onClick={onMerge}>
              Dołącz do moich danych
            </button>
            <button type="button" className="btn" onClick={() => (lost !== "nic" ? setConfirmReplace(true) : onReplace())}>
              Zastąp moje dane
            </button>
            <button type="button" className="btn" onClick={onCancel}>
              Anuluj
            </button>
          </>
        )}
      </div>
    </div>
  );
}
