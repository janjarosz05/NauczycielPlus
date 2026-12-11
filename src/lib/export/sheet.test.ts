import { describe, expect, it } from "vitest";
import { draft, sampleExam } from "../exams/fixtures";
import * as ops from "../exams/ops";
import { buildSheet, excerpt, fileBaseName, fileName, metaLine } from "./sheet";

describe("arkusz", () => {
  it("zawiera tylko zadania z decyzją nauczyciela, w kolejności klasówki", () => {
    let e = sampleExam();
    e = ops.accept(e, "b");
    e = ops.saveEdit(e, "c", draft("Poprawione C", { points: 3 }));
    e = ops.reject(e, "a", "nie pasuje");
    // "d" dalej czeka na decyzję
    const m = buildSheet(e);
    expect(m.tasks.map((t) => [t.no, t.content])).toEqual([
      [1, "Zadanie B"],
      [2, "Poprawione C"],
      [3, "Które organelle prowadzą fotosyntezę?"],
    ]);
    expect(m.totalPoints).toBe(2 + 3 + 1);
    expect(m.key.map((k) => k.answer)).toEqual(["odpowiedź: Zadanie B", "odpowiedź: Poprawione C", "B"]);
  });

  it("pomija puste odpowiedzi w zadaniu zamkniętym", () => {
    const m = buildSheet(sampleExam());
    expect(m.tasks[0].options).toEqual(["Mitochondria", "Chloroplasty", "Rybosomy"]);
  });

  it("buduje linię z informacjami", () => {
    expect(metaLine(buildSheet(sampleExam()))).toBe("biologia · 7 klasa · Czas: 45 min · Razem: 1 pkt");
  });

  it("tworzy bezpieczne nazwy plików bez polskich znaków", () => {
    expect(fileBaseName("Klasówka: Fotosynteza 7b")).toBe("klasowka-fotosynteza-7b");
    expect(fileBaseName("Źdźbło, łąka i żółw!")).toBe("zdzblo-laka-i-zolw");
    expect(fileBaseName("   ")).toBe("klasowka");
    const m = buildSheet(sampleExam());
    expect(fileName(m, "uczen", "pdf")).toBe("fotosynteza-sprawdzian.pdf");
    expect(fileName(m, "klucz", "docx")).toBe("fotosynteza-sprawdzian-klucz.docx");
  });

  it("skraca długą treść w kluczu", () => {
    expect(excerpt("a ".repeat(100), 10)).toBe("a a a a a…");
  });
});
