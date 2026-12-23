import { describe, expect, it } from "vitest";
import { draft, sampleExam } from "./fixtures";
import * as ops from "./ops";

const ids = (items: ops.Item[]) => items.map((p) => p.id);

describe("decyzje nauczyciela", () => {
  it("nowe propozycje AI czekają, a własne zadanie od razu jest w klasówce", () => {
    const e = sampleExam();
    expect(ids(ops.pendingItems(e))).toEqual(["a", "b", "c", "d"]);
    expect(ids(ops.keptItems(e))).toEqual(["own"]);
  });

  it("akceptacja przenosi propozycję do klasówki i liczy punkty", () => {
    const e = ops.accept(sampleExam(), "b");
    expect(ids(ops.keptItems(e))).toEqual(["b", "own"]);
    expect(ops.summary(e)).toEqual({ kept: 2, points: 3, pending: 3, rejected: 0 });
  });

  it("edycja zachowuje oryginał AI, a powrót do wersji AI go przywraca", () => {
    let e = ops.saveEdit(sampleExam(), "a", draft("Moja wersja"));
    const a = e.items.find((p) => p.id === "a")!;
    expect(a.decision).toBe("edited");
    expect(a.draft.content).toBe("Moja wersja");
    expect(a.original.content).toBe("Zadanie A");

    e = ops.revertToAi(e, "a");
    const back = e.items.find((p) => p.id === "a")!;
    expect(back.decision).toBe("accepted");
    expect(back.draft.content).toBe("Zadanie A");
  });

  it("zapis bez zmian to zwykła akceptacja", () => {
    const e = ops.saveEdit(sampleExam(), "a", draft("Zadanie A"));
    expect(e.items[0].decision).toBe("accepted");
  });

  it("odrzucenie zapamiętuje powód, a przywrócenie go czyści", () => {
    let e = ops.reject(sampleExam(), "c", "za łatwe");
    expect(e.items[2]).toMatchObject({ decision: "rejected", rejectionReason: "za łatwe" });
    e = ops.restore(e, "c");
    expect(e.items[2].decision).toBe("pending");
    expect(e.items[2].rejectionReason).toBeUndefined();
  });

  it("wyjęcie z klasówki: propozycja AI wraca do skrzynki z poprawkami, usunięte własne zadanie można przywrócić", () => {
    let e = ops.saveEdit(sampleExam(), "a", draft("Moja wersja"));
    e = ops.takeOut(e, "a");
    expect(e.items[0]).toMatchObject({ decision: "pending", draft: { content: "Moja wersja" } });
    e = ops.takeOut(e, "own");
    expect(ids(ops.keptItems(e))).not.toContain("own");
    expect(ids(ops.rejectedItems(e))).toEqual(["own"]);
    e = ops.restore(e, "own");
    expect(ids(ops.keptItems(e))).toEqual(["own"]);
  });

  it("poprawiona, wyjęta i wzięta z powrotem propozycja nadal jest „poprawiona”", () => {
    let e = ops.saveEdit(sampleExam(), "a", draft("Moja wersja"));
    e = ops.accept(ops.takeOut(e, "a"), "a");
    expect(e.items[0]).toMatchObject({ decision: "edited", draft: { content: "Moja wersja" } });
    e = ops.accept(ops.takeOut(ops.revertToAi(e, "a"), "a"), "a");
    expect(e.items[0].decision).toBe("accepted");
  });

  it("zapis bez zmian zadania z trzema odpowiedziami to akceptacja, a nie poprawka", () => {
    const closed = draft("Kiedy?", { type: "zamkniete", options: ["1569", "1385", "1410"], answer: "A" });
    let e = { ...sampleExam(), items: [ops.newProposal("z", closed)] };
    e = ops.saveEdit(e, "z", { ...closed, options: ["1569 ", "1385", "1410", ""] });
    expect(e.items[0].decision).toBe("accepted");
  });

  it("suma punktów nie gubi się na ułamkach", () => {
    const e = { ...sampleExam(), items: [0.1, 0.2, 1.5].map((points, i) => ops.newOwnTask(`p${i}`, draft("x", { points }))) };
    expect(ops.summary(e).points).toBe(1.8);
  });

  it("przy kolejnej prośbie AI wie, co już jest, co czeka i co nauczyciel odrzucił", () => {
    let e = ops.accept(sampleExam(), "b");
    e = ops.reject(e, "c", "za łatwe");
    e = ops.takeOut(e, "own");
    const memory = ops.aiMemory(e);
    expect(memory.existing.map((d) => d.content)).toEqual(["Zadanie B", "Zadanie A", "Zadanie D"]);
    // Usunięte własne zadanie to nie jest odrzucona propozycja AI.
    expect(memory.rejected).toEqual([{ draft: draft("Zadanie C"), reason: "za łatwe" }]);
  });
});

describe("kolejność zadań w klasówce", () => {
  it("przesuwa tylko między zadaniami w klasówce, pomijając propozycje", () => {
    let e = ops.accept(ops.accept(sampleExam(), "a"), "d");
    expect(ids(ops.keptItems(e))).toEqual(["a", "d", "own"]);
    e = ops.move(e, "own", -1);
    expect(ids(ops.keptItems(e))).toEqual(["a", "own", "d"]);
    e = ops.move(e, "a", 1);
    expect(ids(ops.keptItems(e))).toEqual(["own", "a", "d"]);
  });

  it("zadanie przyjęte nie po kolei kładzie się na końcu, a leżące już na kartce nie zmieniają numerów", () => {
    let e = ops.placeLast(ops.accept(sampleExam(), "c"), "c");
    e = ops.placeLast(ops.accept(e, "a"), "a");
    expect(ids(ops.keptItems(e))).toEqual(["own", "c", "a"]);
    expect(ids(ops.pendingItems(e))).toEqual(["b", "d"]);
    expect(ops.placeLast(e, "nie ma")).toBe(e);
  });

  it("nie przesuwa poza początek ani koniec", () => {
    const e = ops.accept(sampleExam(), "a");
    expect(ops.move(e, "a", -1)).toBe(e);
    expect(ops.move(e, "own", 1)).toBe(e);
  });

  it("zamiennik trafia zaraz za odrzuconą propozycję", () => {
    const e = ops.insertAfter(sampleExam(), "b", [ops.newProposal("b2", draft("Zamiennik"))]);
    expect(ids(e.items)).toEqual(["a", "b", "b2", "c", "d", "own"]);
  });
});

describe("grupa B", () => {
  const calc = draft("Oblicz: 12 · 3 + 4.", { type: "obliczeniowe", answer: "40" });

  /** Klasówka z trzema zadaniami: rachunek, zadanie otwarte i zamknięte zadanie nauczyciela. */
  function threeTasks() {
    let e = sampleExam();
    e = ops.saveEdit(e, "a", calc);
    e = ops.accept(e, "b");
    return e;
  }

  it("jedno kliknięcie daje wersję B każdemu zadaniu w klasówce i tylko im", () => {
    const e = ops.createGroupB(threeTasks());
    expect(e.groupB).toBe(true);
    expect(e.items.map((p) => [p.id, p.variantB?.how])).toEqual([
      ["a", "numbers"],
      ["b", "same"],
      ["c", undefined],
      ["d", undefined],
      ["own", "options"],
    ]);
    expect(ops.groupBSummary(e)).toEqual({ numbers: 1, options: 1, same: 1, own: 0, stale: 0 });
    const a = e.items[0];
    expect(a.variantB?.draft.content).not.toBe(a.draft.content);
    expect(a.variantB?.basedOn).toEqual(a.draft);
    expect(ops.draftFor(a, "A")).toBe(a.draft);
    expect(ops.draftFor(a, "B")).toBe(a.variantB?.draft);
  });

  it("bez grupy B nic się nie dzieje, a po jej usunięciu wersje znikają", () => {
    const one = threeTasks();
    expect(ops.syncGroupB(one)).toBe(one);
    const back = ops.removeGroupB(ops.createGroupB(one));
    expect(back.groupB).toBe(false);
    expect(back.items.every((p) => !("variantB" in p))).toBe(true);
  });

  it("nowe zadanie w klasówce od razu dostaje wersję B", () => {
    let e = ops.createGroupB(threeTasks());
    e = ops.syncGroupB(ops.accept(e, "c"));
    expect(e.items.find((p) => p.id === "c")?.variantB?.how).toBe("same");
  });

  it("gdy nauczyciel zmieni zadanie A, logika liczy wersję B od nowa", () => {
    let e = ops.createGroupB(threeTasks());
    const before = e.items[0].variantB;
    e = ops.syncGroupB(ops.saveEdit(e, "a", { ...calc, content: "Oblicz: 20 · 4 + 6.", answer: "86", points: 5 }));
    const after = e.items[0].variantB;
    expect(after?.how).toBe("numbers");
    expect(after?.draft.content).not.toBe(before?.draft.content);
    expect(after?.draft.points).toBe(5);
    expect(after?.basedOn.content).toBe("Oblicz: 20 · 4 + 6.");
    // Bez zmian w klasówce pilnowanie niczego nie rusza (ten sam obiekt).
    expect(ops.syncGroupB(e)).toBe(e);
  });

  it("zły klucz w grupie A zatrzymuje liczenie wersji B, a poprawiony je wznawia", () => {
    let e = ops.createGroupB(threeTasks());
    e = ops.syncGroupB(ops.saveEdit(e, "a", { ...calc, answer: "41" }));
    expect(e.items[0].variantB?.how).toBe("same");
    expect(e.items[0].variantB?.note).toContain("Klucz grupy A nie zgadza się");
    e = ops.syncGroupB(ops.saveEdit(e, "a", calc));
    expect(e.items[0].variantB?.how).toBe("numbers");
  });

  it("inne losowanie daje inne liczby", () => {
    let e = ops.createGroupB(threeTasks());
    const seen = new Set([e.items[0].variantB?.draft.content]);
    for (let i = 0; i < 5; i++) {
      e = ops.rerollVariant(e, "a");
      seen.add(e.items[0].variantB?.draft.content);
    }
    expect(seen.size).toBe(6);
    expect(e.items[0].variantB?.roll).toBeGreaterThanOrEqual(5);
    // Zadanie „bez zmian” nie ma czego losować.
    const same = e.items[1].variantB;
    expect(ops.rerollVariant(e, "b").items[1].variantB).toBe(same);
  });

  it("własna wersja B zostaje przy zmianach w grupie A, ale punkty idą za grupą A", () => {
    let e = ops.createGroupB(threeTasks());
    e = ops.saveVariantEdit(e, "b", draft("Zadanie B dla drugiej grupy", { points: 9 }));
    let b = e.items[1];
    expect(b.variantB?.how).toBe("own");
    expect(b.variantB?.draft.points).toBe(b.draft.points);
    expect(ops.isVariantStale(b)).toBe(false);

    e = ops.syncGroupB(ops.saveEdit(e, "b", draft("Zadanie B po zmianie", { points: 4 })));
    b = e.items[1];
    expect(b.variantB?.draft.content).toBe("Zadanie B dla drugiej grupy");
    expect(b.variantB?.draft.points).toBe(4);
    expect(ops.isVariantStale(b)).toBe(true);
    expect(ops.groupBSummary(e)).toMatchObject({ own: 1, stale: 1 });

    expect(ops.isVariantStale(ops.keepVariant(e, "b").items[1])).toBe(false);
    const reset = ops.resetVariant(e, "b").items[1];
    expect(reset.variantB?.how).toBe("same");
    expect(reset.variantB?.draft).toEqual(reset.draft);
  });

  it("zapis wersji B bez zmian nie robi z niej wersji nauczyciela", () => {
    const e = ops.createGroupB(threeTasks());
    const logic = e.items[0].variantB!;
    expect(ops.saveVariantEdit(e, "a", logic.draft).items[0].variantB?.how).toBe("numbers");
  });
});
