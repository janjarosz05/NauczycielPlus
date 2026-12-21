import { describe, expect, it } from "vitest";
import { draft, sampleExam } from "../exams/fixtures";
import * as ops from "../exams/ops";
import { DEFAULT_GRADE_SCALE } from "../exams/grades";
import { buildSheet, excerpt, fileBaseName, fileName, gradeLines, gradeNote, groupSuffix, metaLine } from "./sheet";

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
    expect(m.key.map((k) => k.answer)).toEqual(["odpowiedź: Zadanie B", "odpowiedź: Poprawione C", "B. Chloroplasty"]);
  });

  it("pomija puste odpowiedzi w zadaniu zamkniętym", () => {
    const m = buildSheet(sampleExam());
    expect(m.tasks[0].options).toEqual(["Mitochondria", "Chloroplasty", "Rybosomy"]);
  });

  it("buduje linię z informacjami", () => {
    expect(metaLine(buildSheet(sampleExam()))).toBe("biologia · 7 klasa · Czas: 45 min · Razem: 1 pkt");
  });

  it("ułamki punktów są z przecinkiem, a skala liczy się dokładnym krokiem", () => {
    const e = { ...sampleExam(), items: [1.5, 0.25].map((points, i) => ops.newOwnTask(`p${i}`, draft("x", { points }))) };
    const m = buildSheet(e, { gradeScale: DEFAULT_GRADE_SCALE });
    expect(metaLine(m)).toContain("Razem: 1,75 pkt");
    expect(gradeLines(m).at(-1)?.[2]).toBe("1,75");
    expect(gradeLines(m).at(-2)?.[2]).toBe("—");
    expect(gradeNote(m)).toContain("co 0,25 pkt");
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

describe("arkusz: grupy A i B", () => {
  const calc = draft("Oblicz: 12 · 3 + 4.", { type: "obliczeniowe", answer: "40" });
  const exam = () => ops.createGroupB(ops.saveEdit(sampleExam(), "a", calc));

  it("klasówka z jedną grupą nie drukuje nic o grupach", () => {
    const m = buildSheet(sampleExam(), { group: "B" });
    expect(m.group).toBeUndefined();
    expect(groupSuffix(m)).toBe("");
    expect(fileName(m, "uczen", "pdf")).toBe("fotosynteza-sprawdzian.pdf");
  });

  it("grupa A dostaje zadania nauczyciela, grupa B wersje B, a punkty są te same", () => {
    const a = buildSheet(exam(), { group: "A" });
    const b = buildSheet(exam(), { group: "B" });
    expect(a.group).toBe("A");
    expect(b.group).toBe("B");
    expect(a.tasks[0].content).toBe("Oblicz: 12 · 3 + 4.");
    expect(a.key[0].answer).toBe("40");
    expect(b.tasks[0].content).not.toBe(a.tasks[0].content);
    expect(b.tasks[0].content).toMatch(/^Oblicz: \d+ · \d+ \+ \d+\.$/);
    expect(b.key[0].answer).not.toBe("40");
    // Zadanie zamknięte: te same odpowiedzi w innej kolejności, klucz wskazuje tę samą odpowiedź.
    expect([...b.tasks[1].options!].sort()).toEqual([...a.tasks[1].options!].sort());
    expect(b.tasks[1].options).not.toEqual(a.tasks[1].options);
    expect(b.key[1].answer).toMatch(/^[AC]\. Chloroplasty$/);
    expect(b.tasks[1].options!["ABC".indexOf(b.key[1].answer[0])]).toBe("Chloroplasty");
    expect(b.totalPoints).toBe(a.totalPoints);
    expect(b.tasks.map((t) => t.points)).toEqual(a.tasks.map((t) => t.points));
  });

  it("nazwy plików i dopiski mówią, która to grupa", () => {
    const b = buildSheet(exam(), { group: "B" });
    expect(groupSuffix(b)).toBe(" · grupa B");
    expect(fileName(b, "uczen", "pdf")).toBe("fotosynteza-sprawdzian-grupa-b.pdf");
    expect(fileName(b, "klucz", "docx")).toBe("fotosynteza-sprawdzian-grupa-b-klucz.docx");
    expect(fileName(buildSheet(exam()), "klucz", "pdf")).toBe("fotosynteza-sprawdzian-grupa-a-klucz.pdf");
  });
});

describe("arkusz: skala ocen w kluczu", () => {
  const twenty = () => {
    let e = sampleExam();
    for (const id of ["a", "b", "c", "d"]) e = ops.saveEdit(e, id, draft(`Zadanie ${id}`, { points: 5 }));
    return ops.takeOut(e, "own");
  };

  it("bez skali z profilu albo po wyłączeniu przez nauczyciela klucz nie ma skali", () => {
    expect(buildSheet(twenty()).grades).toBeUndefined();
    expect(buildSheet({ ...twenty(), gradesInKey: false }, { gradeScale: DEFAULT_GRADE_SCALE }).grades).toBeUndefined();
  });

  it("przelicza progi na punkty tej klasówki", () => {
    const m = buildSheet(twenty(), { gradeScale: DEFAULT_GRADE_SCALE });
    expect(m.totalPoints).toBe(20);
    expect(gradeLines(m)).toEqual([
      ["niedostateczny (1)", "poniżej 30%", "0–5"],
      ["dopuszczający (2)", "od 30%", "6–9"],
      ["dostateczny (3)", "od 50%", "10–14"],
      ["dobry (4)", "od 75%", "15–17"],
      ["bardzo dobry (5)", "od 90%", "18–19"],
      ["celujący (6)", "od 100%", "20"],
    ]);
    expect(gradeNote(m)).toBe("Razem 20 pkt. Ocena należy się od pełnego progu, przedziały liczone co 1 pkt.");
  });

  it("z połówkami punktów liczy co pół punktu i mówi, której oceny nie da się dostać", () => {
    const e = ops.saveEdit(sampleExam(), "a", draft("Jedyne zadanie", { points: 2.5 }));
    const m = buildSheet(ops.takeOut(e, "own"), { gradeScale: DEFAULT_GRADE_SCALE });
    expect(m.grades?.step).toBe(0.5);
    expect(gradeLines(m).map((l) => l[2])).toEqual(["0–0,5", "1", "1,5", "2", "—", "2,5"]);
    expect(gradeNote(m)).toBe(
      "Razem 2,5 pkt. Ocena należy się od pełnego progu, przedziały liczone co 0,5 pkt. Przy tej liczbie punktów nie da się uzyskać oceny: bardzo dobry (5).",
    );
  });

  it("pusta klasówka nie ma skali", () => {
    expect(buildSheet({ ...sampleExam(), items: [] }, { gradeScale: DEFAULT_GRADE_SCALE }).grades).toBeUndefined();
  });
});

describe("arkusz: styl wydruku", () => {
  it("bez wyboru jest klasyczny, z profilu bierze domyślny, a wybór przy klasówce wygrywa", () => {
    const e = ops.accept(sampleExam(), "b");
    expect(buildSheet(e).style).toBe("klasyczny");
    expect(buildSheet(e, { style: "kratka" }).style).toBe("kratka");
    expect(buildSheet({ ...e, sheetStyle: "ramki" }, { style: "kratka" }).style).toBe("ramki");
  });

  it("styl, którego już nie ma, nie psuje arkusza", () => {
    const e = { ...ops.accept(sampleExam(), "b"), sheetStyle: "gotyk" as never };
    expect(buildSheet(e).style).toBe("klasyczny");
    expect(buildSheet(e, { style: "oszczedny" }).style).toBe("oszczedny");
  });

  it("styl nie zmienia zadań, klucza ani punktów", () => {
    const e = ops.createGroupB(ops.accept(sampleExam(), "b"));
    const classic = buildSheet(e, { group: "B", gradeScale: DEFAULT_GRADE_SCALE });
    const large = buildSheet({ ...e, sheetStyle: "duzy-druk" }, { group: "B", gradeScale: DEFAULT_GRADE_SCALE });
    expect(large.style).toBe("duzy-druk");
    expect({ ...large, style: classic.style }).toEqual(classic);
  });
});
