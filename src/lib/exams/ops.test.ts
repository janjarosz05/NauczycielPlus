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

  it("wyjęcie z klasówki: propozycja AI wraca do skrzynki z poprawkami, własne zadanie znika", () => {
    let e = ops.saveEdit(sampleExam(), "a", draft("Moja wersja"));
    e = ops.takeOut(e, "a");
    expect(e.items[0]).toMatchObject({ decision: "pending", draft: { content: "Moja wersja" } });
    e = ops.takeOut(e, "own");
    expect(ids(e.items)).not.toContain("own");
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
