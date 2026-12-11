import { describe, expect, it } from "vitest";
import { CODE, sampleVideo, sceneDraft } from "./fixtures";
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

describe("decyzje o scenach", () => {
  it("nowa scena czeka na decyzję i nie trafia do filmiku", () => {
    const v = withScenes();
    expect(ops.summary(v)).toEqual({ storyboard: 3, kept: 0, pending: 3, missing: 0, duration: 0 });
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
