import { afterEach, describe, expect, it, vi } from "vitest";
import { HISTORY_LESSON } from "../exams/fixtures";
import { checkTask } from "../exams/guard";
import { groundTask, indexMaterial, splitPassages } from "../exams/material";
import { makeVariant } from "../exams/variant";
import { DEFAULT_PROFILE, reviveProfile } from "../profile";
import { DEFAULT_GRADE_SCALE } from "../exams/grades";
import { mockProvider } from "./mock";
import type { ProposeTasksInput } from "./provider";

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

describe("udawane AI: klasówka z tekstu lekcji", () => {
  const ask = async (over: Partial<ProposeTasksInput>) => {
    vi.useFakeTimers();
    const asked = mockProvider.proposeTasks({
      topic: "unia lubelska",
      count: 4,
      types: ["zamkniete", "otwarte", "prawda-falsz", "uzupelnianie"],
      profile: DEFAULT_PROFILE,
      material: HISTORY_LESSON,
      ...over,
    });
    await vi.runAllTimersAsync();
    return asked;
  };
  const idx = indexMaterial(HISTORY_LESSON)!;

  it("każde zadanie ma cytat z tekstu, a cztery zadania są z czterech różnych fragmentów", async () => {
    const tasks = await ask({});
    expect(tasks.map((t) => t.type)).toEqual(["zamkniete", "otwarte", "prawda-falsz", "uzupelnianie"]);
    const passages = new Set<number>();
    for (const t of tasks) {
      expect(HISTORY_LESSON.replace(/\s+/g, " "), t.content).toContain(t.source);
      const g = groundTask(t, idx);
      expect(g.checks.filter((c) => c.status !== "ok"), t.content).toEqual([]);
      expect(checkTask(t).filter((c) => c.status === "problem"), t.content).toEqual([]);
      passages.add(g.passage!.index);
    }
    expect(passages.size).toBe(4);
  });

  it("luka w zdaniu z datą: kluczem jest data z tekstu", async () => {
    const tasks = await ask({ count: 8, types: ["uzupelnianie"] });
    const withYear = tasks.find((t) => t.source?.includes("1573"));
    expect(withYear?.content).toContain("________");
    expect(withYear?.answer).toBe("1573");
  });

  it("prośba o pominięte fragmenty: zadania tylko z nich", async () => {
    const [, second, third] = splitPassages(HISTORY_LESSON);
    const tasks = await ask({ count: 2, types: ["otwarte"], focus: [second, third] });
    expect(tasks.map((t) => groundTask(t, idx).passage?.index).sort()).toEqual([1, 2]);
  });

  it("nie powtarza zdań z zadań, które już są w klasówce", async () => {
    const [first] = await ask({ count: 1, types: ["otwarte"], focus: [splitPassages(HISTORY_LESSON)[0]] });
    const again = await ask({ count: 2, types: ["otwarte"], focus: [splitPassages(HISTORY_LESSON)[0]], existing: [first] });
    expect(again.map((t) => t.source)).not.toContain(first.source);
  });

  it("zadania obliczeniowe zostają rachunkami bez cytatu", async () => {
    const [t] = await ask({ count: 1, types: ["obliczeniowe"] });
    expect(t.source).toBeUndefined();
    expect(checkTask(t).map((c) => c.status)).toEqual(["ok"]);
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

  it("własny motyw na start zostaje, dopóki jest na liście własnych motywów", () => {
    const school = {
      id: "wlasny-szkola",
      name: "Barwy szkoły",
      base: { bg: "#FFFFFF", ink: "#1B1B3A", accent: "#003B8E", highlight: "#F2B705", cover: "#7A0019" },
      font: "serif",
      deco: "side",
    };
    expect(reviveProfile({ name: "Pani Anna" }).ownThemes).toEqual([]);
    const p = reviveProfile({ theme: "wlasny-szkola", ownThemes: [school] });
    expect(p.theme).toBe("wlasny-szkola");
    expect(p.ownThemes).toEqual([school]);
    // Motyw usunięty z listy (albo zepsuty wpis) nie zostaje motywem na start.
    expect(reviveProfile({ theme: "wlasny-szkola", ownThemes: [] }).theme).toBe("szalwia");
    expect(reviveProfile({ theme: "wlasny-szkola", ownThemes: [{ ...school, base: {} }] })).toMatchObject({ theme: "szalwia", ownThemes: [] });
  });
});
