/**
 * Kopia zapasowa: wszystkie dane nauczyciela (profil, klasówki, prezentacje, filmiki) w jednym pliku JSON.
 *
 * Dane żyją tylko w localStorage tej przeglądarki. Plik kopii pozwala je przechować i przenieść
 * na inny komputer. Wczytanie kopii nigdy nie dzieje się samo: nauczyciel najpierw widzi plan
 * (co dojdzie, co się zmieni, co zostanie) i dopiero wtedy decyduje.
 */
import { plural } from "./pl";

/** Znacznik formatu pliku. Został z czasów nazwy „Nauczyciel Plus”, żeby stare kopie dalej się wczytywały. */
export const BACKUP_FORMAT = "nauczyciel-plus-kopia";
export const BACKUP_VERSION = 1;

export const COLLECTIONS = ["exams", "presentations", "videos"] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

export const STORAGE_KEYS: Record<CollectionName | "profile", string> = {
  profile: "np.profile",
  exams: "np.exams",
  presentations: "np.presentations",
  videos: "np.videos",
};

export type Doc = Record<string, unknown> & { id: string; updatedAt: number };
type Docs = Record<string, Doc>;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  profile: Record<string, unknown> | null;
  exams: Docs;
  presentations: Docs;
  videos: Docs;
}

type ReadStorage = Pick<Storage, "getItem">;
type WriteStorage = Pick<Storage, "getItem" | "setItem">;

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

function readJson(storage: ReadStorage, key: string): unknown {
  const raw = storage.getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Zostawia dokumenty, które da się wczytać (obiekty), i liczy pominięte. Id bierze z klucza. */
function cleanDocs(raw: unknown): { docs: Docs; skipped: number } {
  const docs: Docs = {};
  let skipped = 0;
  if (!isObject(raw)) return { docs, skipped };
  for (const [id, doc] of Object.entries(raw)) {
    if (!id || !isObject(doc)) {
      skipped += 1;
      continue;
    }
    docs[id] = { ...doc, id, updatedAt: typeof doc.updatedAt === "number" ? doc.updatedAt : 0 };
  }
  return { docs, skipped };
}

/** Zbiera wszystko, co ta przeglądarka ma zapisane, w jeden obiekt kopii. */
export function makeBackup(storage: ReadStorage, now: Date): Backup {
  const profile = readJson(storage, STORAGE_KEYS.profile);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now.toISOString(),
    profile: isObject(profile) ? profile : null,
    exams: cleanDocs(readJson(storage, STORAGE_KEYS.exams)).docs,
    presentations: cleanDocs(readJson(storage, STORAGE_KEYS.presentations)).docs,
    videos: cleanDocs(readJson(storage, STORAGE_KEYS.videos)).docs,
  };
}

/** np. pogodzinach-kopia-2026-12-12.json (data lokalna) */
export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `pogodzinach-kopia-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

export type ParsedBackup = { ok: true; backup: Backup; skipped: number } | { ok: false; error: string };

/** Sprawdza plik kopii. Błędy są po polsku i mówią, co zrobić. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "Nie da się odczytać tego pliku. Wybierz plik kopii PoGodzinach (.json)." };
  }
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT) {
    return { ok: false, error: "To nie jest plik kopii PoGodzinach." };
  }
  if (typeof raw.version !== "number" || raw.version > BACKUP_VERSION) {
    return { ok: false, error: "Ten plik zapisała nowsza wersja aplikacji. Zaktualizuj aplikację i spróbuj jeszcze raz." };
  }
  const exams = cleanDocs(raw.exams);
  const presentations = cleanDocs(raw.presentations);
  const videos = cleanDocs(raw.videos);
  return {
    ok: true,
    skipped: exams.skipped + presentations.skipped + videos.skipped,
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt : "",
      profile: isObject(raw.profile) ? raw.profile : null,
      exams: exams.docs,
      presentations: presentations.docs,
      videos: videos.docs,
    },
  };
}

/** Czy profil ma cokolwiek wpisanego przez nauczyciela. */
export function profileHasContent(profile: Record<string, unknown> | null): boolean {
  if (!profile) return false;
  return ["name", "subject", "level", "notes"].some((k) => typeof profile[k] === "string" && profile[k] !== "");
}

export interface MergeCounts {
  /** Nie ma ich w tej przeglądarce: dojdą. */
  added: number;
  /** W pliku jest nowsza wersja: zastąpi tę z przeglądarki. */
  updated: number;
  /** W przeglądarce jest ta sama albo nowsza wersja: zostaje. */
  kept: number;
}

export interface ImportPlan {
  merge: Record<CollectionName, MergeCounts>;
  /** Przy zastąpieniu: tyle dokumentów z przeglądarki zniknie, bo nie ma ich w pliku. */
  lostOnReplace: Record<CollectionName, number>;
  /** Przy dołączaniu profil z pliku jest brany tylko wtedy, gdy w przeglądarce profil jest pusty. */
  profileOnMerge: "keep" | "take" | "none";
}

export function planImport(current: Backup, incoming: Backup): ImportPlan {
  const merge = {} as Record<CollectionName, MergeCounts>;
  const lostOnReplace = {} as Record<CollectionName, number>;
  for (const c of COLLECTIONS) {
    const counts: MergeCounts = { added: 0, updated: 0, kept: 0 };
    for (const [id, doc] of Object.entries(incoming[c])) {
      const mine = current[c][id];
      if (!mine) counts.added += 1;
      else if (doc.updatedAt > mine.updatedAt) counts.updated += 1;
      else counts.kept += 1;
    }
    merge[c] = counts;
    lostOnReplace[c] = Object.keys(current[c]).filter((id) => !incoming[c][id]).length;
  }
  const profileOnMerge = !incoming.profile ? "none" : profileHasContent(current.profile) ? "keep" : "take";
  return { merge, lostOnReplace, profileOnMerge };
}

/** Dołączanie: nowe dokumenty dochodzą, przy tym samym id wygrywa nowsza wersja. Nic nie znika. */
export function mergeBackups(current: Backup, incoming: Backup): Backup {
  const out: Backup = { ...current };
  for (const c of COLLECTIONS) {
    const docs: Docs = { ...current[c] };
    for (const [id, doc] of Object.entries(incoming[c])) {
      if (!docs[id] || doc.updatedAt > docs[id].updatedAt) docs[id] = doc;
    }
    out[c] = docs;
  }
  out.profile = profileHasContent(current.profile) ? current.profile : (incoming.profile ?? current.profile);
  return out;
}

/** Zastąpienie: w przeglądarce zostaje dokładnie to, co w pliku (profil tylko wtedy, gdy plik go ma). */
export function replaceWith(current: Backup, incoming: Backup): Backup {
  return { ...incoming, profile: incoming.profile ?? current.profile };
}

/** Zapisuje kopię w magazynie. Zwraca klucze, które się zmieniły (żeby odświeżyć widoki). */
export function writeBackup(storage: WriteStorage, backup: Backup): string[] {
  const values: [string, unknown][] = [
    [STORAGE_KEYS.exams, backup.exams],
    [STORAGE_KEYS.presentations, backup.presentations],
    [STORAGE_KEYS.videos, backup.videos],
  ];
  if (backup.profile) values.push([STORAGE_KEYS.profile, backup.profile]);
  const changed: string[] = [];
  for (const [key, value] of values) {
    const json = JSON.stringify(value);
    if (storage.getItem(key) !== json) {
      storage.setItem(key, json);
      changed.push(key);
    }
  }
  return changed;
}

const NOUNS: Record<CollectionName, [string, string, string]> = {
  exams: ["klasówka", "klasówki", "klasówek"],
  presentations: ["prezentacja", "prezentacje", "prezentacji"],
  videos: ["filmik", "filmiki", "filmików"],
};

/** np. „2 klasówki, 1 filmik” albo „nic” */
export function describeCounts(counts: Partial<Record<CollectionName, number>>): string {
  const parts = COLLECTIONS.filter((c) => (counts[c] ?? 0) > 0).map((c) => {
    const n = counts[c] ?? 0;
    return `${n} ${plural(n, ...NOUNS[c])}`;
  });
  return parts.length ? parts.join(", ") : "nic";
}

export function countDocs(b: Backup): Record<CollectionName, number> {
  return { exams: Object.keys(b.exams).length, presentations: Object.keys(b.presentations).length, videos: Object.keys(b.videos).length };
}

/** Co ile dni przypominamy o kopii zapasowej. Safari kasuje dane strony po 7 dniach bez wejścia na nią. */
export const BACKUP_EVERY_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

const olderThan = (iso: string, nowMs: number, days: number) => {
  const t = Date.parse(iso);
  return !Number.isFinite(t) || nowMs - t >= days * DAY_MS;
};

/**
 * Czy przypomnieć o kopii: są materiały, a ostatnia kopia jest starsza niż tydzień (albo jej nie ma)
 * i nauczyciel nie odłożył przypomnienia w ostatnim tygodniu.
 */
export function backupReminderDue(nowMs: number, materials: number, lastBackupIso: string, snoozedIso: string): boolean {
  if (materials <= 0) return false;
  if (lastBackupIso && !olderThan(lastBackupIso, nowMs, BACKUP_EVERY_DAYS)) return false;
  if (snoozedIso && !olderThan(snoozedIso, nowMs, BACKUP_EVERY_DAYS)) return false;
  return true;
}

/** „dziś”, „wczoraj”, „5 dni temu” albo pusty napis, gdy kopii nie było. */
export function daysAgo(iso: string, nowMs: number): string {
  const t = Date.parse(iso);
  if (!iso || !Number.isFinite(t)) return "";
  const days = Math.floor((nowMs - t) / DAY_MS);
  if (days <= 0) return "dziś";
  if (days === 1) return "wczoraj";
  return `${days} ${plural(days, "dzień", "dni", "dni")} temu`;
}
