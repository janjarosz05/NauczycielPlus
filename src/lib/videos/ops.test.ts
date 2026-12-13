import { describe, expect, it } from "vitest";
import { parseScene } from "../animation/code";
import { CODE, sampleVideo, sceneDraft } from "./fixtures";
import type { AutoFixReport } from "../types";
import * as ops from "./ops";

/** Zatwierdza scenariusz i dodaje po jednej propozycji sceny (s1, s2, s3). */
function withScenes() {
  let v = ops.approveStoryboard(sampleVideo());
  v = ops.addScene(v, ops.newSceneProposal("s1", "i1", sceneDraft(CODE.plansza)));
  v = ops.addScene(v, ops.newSceneProposal("s2", "i2", sceneDraft(CODE.punkty)));
  v = ops.addScene(v, ops.newSceneProposal("s3", "i3", sceneDraft(CODE.pytanie)));
  return v;
}

describe("scenariusz filmiku", () => {
  it("nauczyciel poprawia, zmienia rodzaj sceny, dodaje, przesuwa i usuwa", () => {
    let v = ops.updateStoryboardItem(sampleVideo(), "i2", { kind: "schemat" });
    v = ops.addStoryboardItem(v, "i4", { kind: "wykres", title: "Wykres", goal: "" });
    v = ops.moveStoryboardItem(v, "i4", -1);
    v = ops.removeStoryboardItem(v, "i1");
    expect(v.storyboard.map((o) => [o.id, ops.itemOrigin(o)])).toEqual([
      ["i2", "edited"],
      ["i4", "teacher"],
      ["i3", "ai"],
    ]);
  });

  it("sceny powstają dopiero po zatwierdzeniu scenariusza z tytułami", () => {
    const v = ops.updateStoryboardItem(sampleVideo(), "i1", { title: " " });
    expect(ops.canApprove(v)).toBe(false);
    expect(ops.approveStoryboard(v).stage).toBe("storyboard");
    expect(ops.approveStoryboard(sampleVideo()).stage).toBe("scenes");
  });
});

/** Kod, który parser odrzuca (sprawdza to test poniżej). Taki kod mógł trafić do zapisu ze starszą wersją parsera. */
const BROKEN = "rodzaj: punkty\nczas: 2\n- a\n- b";

describe("sceny a zmiany punktów scenariusza", () => {
  /** Scena i2 napisana dla punktu w obecnej wersji (z polem forItem). */
  function withItemScene() {
    const v = ops.approveStoryboard(sampleVideo());
    return ops.addScene(v, ops.newSceneProposal("s2", "i2", sceneDraft(CODE.punkty), v.storyboard[1]));
  }

  it("scena jest nieaktualna po zmianie tytułu, a po zostawieniu wraca do aktualnej", () => {
    const v = withItemScene();
    const scene = ops.currentScene(v, "i2");
    expect(scene && ops.isStale(scene, v.storyboard[1])).toBe(false);

    const changed = ops.updateStoryboardItem(v, "i2", { title: "Nowy tytuł" });
    const staleScene = ops.currentScene(changed, "i2");
    expect(staleScene && ops.isStale(staleScene, changed.storyboard[1])).toBe(true);
    expect(ops.summary(changed).stale).toBe(1);

    const kept = ops.keepSceneForItem(changed, "s2");
    const keptScene = ops.currentScene(kept, "i2");
    expect(keptScene && ops.isStale(keptScene, kept.storyboard[1])).toBe(false);
    expect(keptScene?.decision).toBe("pending");
    expect(ops.summary(kept).stale).toBe(0);
  });

  it("zmiana samych białych znaków wokół tytułu nie czyni sceny nieaktualną, zmiana rodzaju czyni", () => {
    const v = withItemScene();
    const spaced = ops.updateStoryboardItem(v, "i2", { title: " Pojęcia " });
    expect(ops.summary(spaced).stale).toBe(0);

    const kindChanged = ops.updateStoryboardItem(v, "i2", { kind: "schemat" });
    expect(ops.summary(kindChanged).stale).toBe(1);
  });

  it("scena bez forItem (stare dane) nigdy nie jest nieaktualna", () => {
    const v = ops.updateStoryboardItem(withScenes(), "i2", { title: "Zupełnie nowy" });
    const scene = ops.currentScene(v, "i2");
    expect(scene && ops.isStale(scene, v.storyboard[1])).toBe(false);
    expect(ops.summary(v).stale).toBe(0);
  });

  it("podsumowanie liczy nieaktualne i błędne sceny, a w filmiku tylko poprawne zaakceptowane", () => {
    let v = ops.approveStoryboard(sampleVideo());
    v = ops.addScene(v, ops.newSceneProposal("s1", "i1", sceneDraft(CODE.plansza), v.storyboard[0]));
    v = ops.addScene(v, ops.newSceneProposal("s2", "i2", sceneDraft(CODE.punkty), v.storyboard[1]));
    v = ops.addScene(v, ops.newSceneProposal("s3", "i3", sceneDraft(CODE.pytanie), v.storyboard[2]));
    v = ops.acceptScene(ops.acceptScene(ops.acceptScene(v, "s1"), "s2"), "s3");
    // Zaakceptowana scena s3 dostaje kod, którego parser już nie przyjmuje.
    v = { ...v, scenes: v.scenes.map((s) => (s.id === "s3" ? { ...s, draft: sceneDraft(BROKEN) } : s)) };
    v = ops.updateStoryboardItem(v, "i2", { title: "Inny tytuł" });

    expect(ops.summary(v)).toEqual({ storyboard: 3, kept: 2, pending: 0, missing: 0, stale: 1, invalid: 1, duration: 10 });
  });

  it("zaakceptowana scena, której kod przestał być poprawny, nie trafia do filmiku ani do licznika", () => {
    expect(parseScene(BROKEN).ok).toBe(false);
    let v = ops.acceptScene(withScenes(), "s3");
    v = { ...v, scenes: v.scenes.map((s) => (s.id === "s3" ? { ...s, draft: sceneDraft(BROKEN) } : s)) };
    expect(ops.summary(v)).toMatchObject({ kept: 0, invalid: 1 });
    expect(ops.film(v)).toEqual([]);
  });
});

describe("decyzje o scenach", () => {
  it("nowa scena czeka na decyzję i nie trafia do filmiku", () => {
    const v = withScenes();
    expect(ops.summary(v)).toEqual({ storyboard: 3, kept: 0, pending: 3, missing: 0, stale: 0, invalid: 0, duration: 0 });
    expect(ops.film(v)).toEqual([]);
  });

  it("do filmiku trafiają zaakceptowane sceny w kolejności scenariusza", () => {
    let v = ops.acceptScene(withScenes(), "s3");
    v = ops.acceptScene(v, "s1");
    v = ops.moveStoryboardItem(v, "i3", -1);
    expect(ops.film(v).map((f) => f.spec.kind)).toEqual(["plansza", "pytanie"]);
    expect(ops.summary(v).duration).toBe(14);
  });

  it("scena z błędnym kodem nie może zostać zaakceptowana ani zapisana", () => {
    let v = ops.addScene(ops.approveStoryboard(sampleVideo()), ops.newSceneProposal("bad", "i2", sceneDraft("rodzaj: film")));
    v = ops.acceptScene(v, "bad");
    expect(ops.currentScene(v, "i2")?.decision).toBe("pending");
    v = ops.saveSceneEdit(withScenes(), "s2", sceneDraft("rodzaj: punkty"));
    expect(ops.currentScene(v, "i2")?.draft.code).toBe(CODE.punkty);
  });

  it("poprawka nauczyciela oznacza scenę jako poprawioną, powrót do wersji AI ją przywraca", () => {
    let v = ops.saveSceneEdit(withScenes(), "s2", sceneDraft(`${CODE.punkty}\n- Glukoza`));
    expect(ops.currentScene(v, "i2")?.decision).toBe("edited");
    expect(ops.film(v)[0].spec).toMatchObject({ kind: "punkty", items: ["Chlorofil", "Światło", "Glukoza"] });
    v = ops.revertSceneToAi(v, "s2");
    expect(ops.currentScene(v, "i2")).toMatchObject({ decision: "accepted", draft: { code: CODE.punkty } });
  });

  it("odrzucenie zostawia historię i zwalnia miejsce na nową propozycję", () => {
    let v = ops.rejectScene(withScenes(), "s2", "za mało konkretów");
    expect(ops.currentScene(v, "i2")).toBeUndefined();
    expect(ops.missingScenes(v).map((o) => o.id)).toEqual(["i2"]);
    expect(ops.rejectedScenes(v, "i2")[0].rejectionReason).toBe("za mało konkretów");
    v = ops.addScene(v, ops.newSceneProposal("s2b", "i2", sceneDraft(CODE.punkty)));
    expect(ops.currentScene(v, "i2")?.id).toBe("s2b");
    expect(ops.addScene(v, ops.newSceneProposal("dup", "i2", sceneDraft(CODE.punkty)))).toBe(v);
  });

  it("czas w zapisie minuty:sekundy", () => {
    expect(ops.formatDuration(42)).toBe("0:42");
    expect(ops.formatDuration(125.4)).toBe("2:05");
  });
});

describe("raport pętli poprawek przy scenie", () => {
  const report: AutoFixReport = { rounds: 1, sent: ["Punkt nie leży na wykresie."], shown: "fixed", remaining: 0 };

  it("zostaje przy propozycji, gdy kontrola miała uwagi do pierwszej wersji", () => {
    const scene = ops.newSceneProposal("s1", "i1", sceneDraft(CODE.plansza), undefined, report);
    expect(scene.autoFix).toEqual(report);
    const v = ops.acceptScene(ops.addScene(ops.approveStoryboard(sampleVideo()), scene), "s1");
    expect(ops.currentScene(v, "i1")?.autoFix).toEqual(report);
  });

  it("nie ma go, gdy pierwsza wersja przeszła kontrolę", () => {
    const clean: AutoFixReport = { rounds: 0, sent: [], shown: "first", remaining: 0 };
    expect(ops.newSceneProposal("s1", "i1", sceneDraft(CODE.plansza), undefined, clean)).not.toHaveProperty("autoFix");
    expect(ops.newSceneProposal("s1", "i1", sceneDraft(CODE.plansza))).not.toHaveProperty("autoFix");
  });
});
