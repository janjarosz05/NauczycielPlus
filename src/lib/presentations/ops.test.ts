import { describe, expect, it } from "vitest";
import { buildDeck, deckFileName } from "../export/deck";
import { baseOf, DEFAULT_THEME, newOwnTheme, ownToTheme, themeOf } from "../themes";
import { samplePresentation, slideDraft } from "./fixtures";
import * as ops from "./ops";

/** Zatwierdza konspekt i dodaje po jednej propozycji slajdu (s1, s2, s3) do każdego punktu. */
function withSlides() {
  let p = ops.approveOutline(samplePresentation());
  p.outline.forEach((o, i) => {
    p = ops.addSlide(p, ops.newSlideProposal(`s${i + 1}`, o.id, slideDraft(o.title)));
  });
  return p;
}

describe("konspekt", () => {
  it("od AI trafia na etap konspektu i zapamiętuje tytuły AI", () => {
    const p = samplePresentation();
    expect(p.stage).toBe("outline");
    expect(p.outline.map((o) => ops.outlineOrigin(o))).toEqual(["ai", "ai", "ai"]);
  });

  it("nauczyciel może poprawiać, dodawać, przesuwać i usuwać punkty", () => {
    let p = ops.updateOutlineItem(samplePresentation(), "o2", { title: "Przebieg fotosyntezy" });
    p = ops.addOutlineItem(p, "o4", { title: "Doświadczenie", goal: "" });
    p = ops.moveOutlineItem(p, "o4", -1);
    p = ops.removeOutlineItem(p, "o1");
    expect(p.outline.map((o) => [o.id, ops.outlineOrigin(o)])).toEqual([
      ["o2", "edited"],
      ["o4", "teacher"],
      ["o3", "ai"],
    ]);
  });

  it("nie da się zatwierdzić pustego konspektu ani punktu bez tytułu", () => {
    const p = ops.updateOutlineItem(samplePresentation(), "o1", { title: "  " });
    expect(ops.canApprove(p)).toBe(false);
    expect(ops.approveOutline(p).stage).toBe("outline");
    expect(ops.approveOutline(samplePresentation()).stage).toBe("slides");
  });
});

describe("slajdy", () => {
  it("po zatwierdzeniu konspektu każdy punkt czeka na slajd", () => {
    const p = ops.approveOutline(samplePresentation());
    expect(ops.missingSlides(p).map((o) => o.id)).toEqual(["o1", "o2", "o3"]);
    expect(ops.summary(withSlides())).toEqual({ outline: 3, kept: 0, pending: 3, missing: 0 });
  });

  it("odrzucony slajd ustępuje miejsca zamiennikowi", () => {
    let p = ops.rejectSlide(withSlides(), "s2", "za dużo tekstu");
    expect(ops.currentSlide(p, "o2")).toBeUndefined();
    expect(ops.missingSlides(p).map((o) => o.id)).toEqual(["o2"]);
    p = ops.addSlide(p, ops.newSlideProposal("s2b", "o2", slideDraft("Nowa wersja")));
    expect(ops.currentSlide(p, "o2")?.id).toBe("s2b");
    expect(ops.rejectedSlides(p, "o2").map((s) => s.rejectionReason)).toEqual(["za dużo tekstu"]);
  });

  it("nie dodaje drugiego slajdu do tego samego punktu ani slajdu do usuniętego punktu", () => {
    const p = withSlides();
    expect(ops.addSlide(p, ops.newSlideProposal("x", "o1", slideDraft("x")))).toBe(p);
    expect(ops.addSlide(p, ops.newSlideProposal("y", "nie-ma", slideDraft("y")))).toBe(p);
  });

  it("edycja zachowuje wersję AI; cofnięcie decyzji zostawia poprawki", () => {
    let p = ops.saveSlideEdit(withSlides(), "s1", slideDraft("Mój wstęp"));
    expect(ops.currentSlide(p, "o1")).toMatchObject({ decision: "edited", original: { title: "Wstęp" } });
    p = ops.undoSlideDecision(p, "s1");
    expect(ops.currentSlide(p, "o1")).toMatchObject({ decision: "pending", draft: { title: "Mój wstęp" } });
    p = ops.revertSlideToAi(p, "s1");
    expect(ops.currentSlide(p, "o1")).toMatchObject({ decision: "accepted", draft: { title: "Wstęp" } });
  });

  it("powrót do konspektu zachowuje slajdy, a usunięty punkt zabiera swój slajd", () => {
    let p = ops.acceptSlide(withSlides(), "s1");
    p = ops.reopenOutline(p);
    p = ops.removeOutlineItem(p, "o3");
    p = ops.approveOutline(p);
    expect(p.slides.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(ops.currentSlide(p, "o1")?.decision).toBe("accepted");
  });
});

describe("eksport prezentacji", () => {
  it("zawiera tylko slajdy z decyzją nauczyciela, w kolejności konspektu", () => {
    let p = withSlides();
    p = ops.acceptSlide(p, "s3");
    p = ops.saveSlideEdit(p, "s1", slideDraft("Mój wstęp", { bullets: ["a", " ", "b"] }));
    // s2 dalej czeka na decyzję
    p = ops.moveOutlineItem(p, "o3", -1);
    const m = buildDeck(p);
    expect(m.slides.map((s) => s.title)).toEqual(["Mój wstęp", "Podsumowanie"]);
    expect(m.slides[0].bullets).toEqual(["a", "b"]);
    expect(m.subtitle).toBe("biologia · 7 klasa");
    expect(deckFileName(m)).toBe("fotosynteza.pptx");
  });

  it("motyw: bez wyboru domyślny albo zapisany przy prezentacji, a podany z edytora trafia do pliku", () => {
    const p = ops.acceptSlide(withSlides(), "s1");
    expect(buildDeck(p).theme).toBe(DEFAULT_THEME);
    expect(buildDeck({ ...p, theme: "kredki" }).theme.id).toBe("kredki");
    expect(buildDeck(p, themeOf("noc")).theme.id).toBe("noc");
    // Własny motyw nauczyciela jedzie do eksportu w całości, z kolorami.
    const own = ownToTheme({ ...newOwnTheme("szkola", DEFAULT_THEME, "Szkoła"), base: { ...baseOf(DEFAULT_THEME), accent: "#003B8E" } });
    expect(buildDeck({ ...p, theme: own.id }, own).theme.colors.accent).toBe("#003B8E");
    // Motyw to tylko wygląd: slajdy są te same.
    expect(buildDeck({ ...p, theme: "kredki" }).slides).toEqual(buildDeck(p).slides);
  });
});
