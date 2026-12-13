import { afterEach, describe, expect, it, vi } from "vitest";
import { checkTask } from "../exams/guard";
import { makeVariant } from "../exams/variant";
import { DEFAULT_PROFILE, reviveProfile } from "../profile";
import { DEFAULT_GRADE_SCALE } from "../exams/grades";
import { mockProvider } from "./mock";

afterEach(() => vi.useRealTimers());

describe("udawane AI: zadania obliczeniowe", () => {
  it("mają prawdziwy rachunek albo równanie, klucz potwierdzony przez strażnika i wersję B z innymi liczbami", async () => {
    vi.useFakeTimers();
    const asked = mockProvider.proposeTasks({ topic: "ułamki", count: 12, types: ["obliczeniowe"], profile: DEFAULT_PROFILE });
    await vi.runAllTimersAsync();
    const tasks = await asked;
    expect(tasks).toHaveLength(12);
    expect(new Set(tasks.map((t) => (t.content.startsWith("Rozwiąż równanie") ? "równanie" : "rachunek"))).size).toBe(2);
    for (const t of tasks) {
      const checks = checkTask(t);
      expect(checks.map((c) => c.status), t.content).toEqual(["ok"]);
      const b = makeVariant(t, "mock");
      expect(b.how, t.content).toBe("numbers");
      expect(checkTask(b.draft).map((c) => c.status), b.draft.content).toEqual(["ok"]);
    }
  });
});

describe("profil z zapisanych danych", () => {
  it("starszy zapis bez skali ocen dostaje skalę przykładową i zachowuje resztę", () => {
    const p = reviveProfile({ name: "Pani Anna", subject: "biologia" });
    expect(p.name).toBe("Pani Anna");
    expect(p.gradeScale).toEqual(DEFAULT_GRADE_SCALE);
    expect(p.taskTypes).toEqual(DEFAULT_PROFILE.taskTypes);
  });

  it("zachowuje skalę nauczyciela, a zepsutą zastępuje przykładową", () => {
    const own = [
      { label: "nzal.", from: 0 },
      { label: "zal.", from: 60 },
    ];
    expect(reviveProfile({ gradeScale: own }).gradeScale).toEqual(own);
    expect(reviveProfile({ gradeScale: "oops" }).gradeScale).toEqual(DEFAULT_GRADE_SCALE);
    expect(reviveProfile(null)).toEqual(DEFAULT_PROFILE);
  });

  it("starszy zapis bez wyglądu dostaje dotychczasowy, a nieznany motyw albo styl wraca do domyślnego", () => {
    expect(reviveProfile({ name: "Pani Anna" })).toMatchObject({ theme: "szalwia", sheetStyle: "klasyczny" });
    expect(reviveProfile({ theme: "noc", sheetStyle: "kratka" })).toMatchObject({ theme: "noc", sheetStyle: "kratka" });
    expect(reviveProfile({ theme: "tecza", sheetStyle: 5 })).toMatchObject({ theme: "szalwia", sheetStyle: "klasyczny" });
  });
});
