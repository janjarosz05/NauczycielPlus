import { describe, expect, it } from "vitest";
import {
  backupFileName,
  describeCounts,
  makeBackup,
  mergeBackups,
  parseBackup,
  planImport,
  replaceWith,
  STORAGE_KEYS,
  writeBackup,
  type Backup,
} from "./backup";

function memoryStorage(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

const exam = (id: string, title: string, updatedAt: number) => ({ id, title, updatedAt, items: [] });
const NOW = new Date(2026, 11, 12, 19, 5);

function browserWith(exams: Record<string, unknown>, profile: unknown = { name: "Anna", subject: "biologia" }) {
  return memoryStorage({ [STORAGE_KEYS.profile]: profile, [STORAGE_KEYS.exams]: exams });
}

describe("zapis kopii", () => {
  it("zbiera profil i wszystkie dokumenty w jeden plik, który da się wczytać z powrotem", () => {
    const storage = browserWith({ a: exam("a", "Fotosynteza", 5) });
    const backup = makeBackup(storage, NOW);
    expect(backup.profile).toEqual({ name: "Anna", subject: "biologia" });
    expect(Object.keys(backup.exams)).toEqual(["a"]);
    expect(backup.presentations).toEqual({});

    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok && parsed.backup).toEqual(backup);
  });

  it("nazwa pliku ma lokalną datę", () => {
    expect(backupFileName(NOW)).toBe("nauczyciel-plus-kopia-2026-12-12.json");
  });
});

describe("sprawdzanie pliku", () => {
  it("odrzuca pliki, które nie są kopią, z jasnym komunikatem", () => {
    expect(parseBackup("to nie JSON")).toEqual({
      ok: false,
      error: "Nie da się odczytać tego pliku. Wybierz plik kopii Nauczyciel Plus (.json).",
    });
    expect(parseBackup(JSON.stringify({ hello: 1 }))).toEqual({ ok: false, error: "To nie jest plik kopii Nauczyciel Plus." });
    const future = JSON.stringify({ format: "nauczyciel-plus-kopia", version: 99 });
    expect(parseBackup(future).ok).toBe(false);
  });

  it("pomija uszkodzone dokumenty i liczy je", () => {
    const text = JSON.stringify({
      format: "nauczyciel-plus-kopia",
      version: 1,
      exams: { a: exam("a", "Dobra", 1), b: "zepsuta", c: null },
      videos: [],
    });
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(Object.keys(parsed.backup.exams)).toEqual(["a"]);
    expect(parsed.skipped).toBe(2);
    expect(parsed.backup.videos).toEqual({});
  });
});

describe("wczytanie kopii", () => {
  const current: Backup = makeBackup(
    browserWith({ a: exam("a", "Moja nowsza", 20), b: exam("b", "Tylko u mnie", 3), c: exam("c", "Starsza u mnie", 1) }),
    NOW,
  );
  const incoming: Backup = makeBackup(
    browserWith(
      { a: exam("a", "Starsza w pliku", 10), c: exam("c", "Nowsza w pliku", 9), d: exam("d", "Tylko w pliku", 4) },
      { name: "Inna osoba" },
    ),
    NOW,
  );

  it("plan mówi, co dojdzie, co się zmieni i co zniknęłoby przy zastąpieniu", () => {
    const plan = planImport(current, incoming);
    expect(plan.merge.exams).toEqual({ added: 1, updated: 1, kept: 1 });
    expect(plan.lostOnReplace.exams).toBe(1);
    expect(plan.profileOnMerge).toBe("keep");
  });

  it("dołączanie: nic nie znika, przy tym samym id wygrywa nowsza wersja, profil zostaje", () => {
    const merged = mergeBackups(current, incoming);
    expect(Object.fromEntries(Object.entries(merged.exams).map(([id, d]) => [id, d.title]))).toEqual({
      a: "Moja nowsza",
      b: "Tylko u mnie",
      c: "Nowsza w pliku",
      d: "Tylko w pliku",
    });
    expect(merged.profile).toEqual(current.profile);
  });

  it("dołączanie bierze profil z pliku, gdy w przeglądarce profil jest pusty", () => {
    const empty = { ...current, profile: { name: "", subject: "", level: "", notes: "" } };
    expect(planImport(empty, incoming).profileOnMerge).toBe("take");
    expect(mergeBackups(empty, incoming).profile).toEqual(incoming.profile);
  });

  it("zastąpienie zostawia dokładnie to, co w pliku", () => {
    const replaced = replaceWith(current, incoming);
    expect(Object.keys(replaced.exams).sort()).toEqual(["a", "c", "d"]);
    expect(replaced.profile).toEqual({ name: "Inna osoba" });
  });

  it("zapis zmienia tylko te klucze, które naprawdę się zmieniły", () => {
    const storage = browserWith({ a: exam("a", "Moja nowsza", 20), b: exam("b", "Tylko u mnie", 3), c: exam("c", "Starsza u mnie", 1) });
    const changed = writeBackup(storage, mergeBackups(makeBackup(storage, NOW), incoming));
    expect(changed).toContain(STORAGE_KEYS.exams);
    expect(changed).not.toContain(STORAGE_KEYS.profile);
    expect(Object.keys(JSON.parse(storage.data.get(STORAGE_KEYS.exams)!)).sort()).toEqual(["a", "b", "c", "d"]);
  });
});

describe("opis liczby dokumentów", () => {
  it("odmienia po polsku", () => {
    expect(describeCounts({ exams: 1, presentations: 2, videos: 5 })).toBe("1 klasówka, 2 prezentacje, 5 filmików");
    expect(describeCounts({ exams: 0, videos: 22 })).toBe("22 filmiki");
    expect(describeCounts({})).toBe("nic");
  });
});
