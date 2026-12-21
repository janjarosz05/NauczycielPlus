import { describe, expect, it } from "vitest";
import { parseScene } from "../animation/code";
import { readingTempo, sceneTexts } from "../animation/reading";
import { samplePresentation, slideDraft } from "../presentations/fixtures";
import * as pres from "../presentations/ops";
import type { Presentation, SlideDraft } from "../types";
import { scenesFromPresentation, videoFromPresentation } from "./fromPresentation";
import * as ops from "./ops";

/** Prezentacja, w której wszystkie slajdy mają już decyzję nauczyciela. */
function accepted(drafts: SlideDraft[]): Presentation {
  let p: Presentation = { ...samplePresentation(), outline: [] };
  drafts.forEach((d, i) => (p = pres.addOutlineItem(p, `o${i}`, { title: d.title, goal: "cel" })));
  p = pres.approveOutline(p);
  drafts.forEach((d, i) => (p = pres.acceptSlide(pres.addSlide(p, pres.newSlideProposal(`s${i}`, `o${i}`, d)), `s${i}`)));
  return p;
}

const ids = () => {
  let n = 0;
  return () => `id${++n}`;
};

const DECK = accepted([
  slideDraft("Droga do unii", { layout: "os-czasu", bullets: ["1385 | Unia w Krewie", "1569 | Unia lubelska"] }),
  slideDraft("Przyczyny", { layout: "schemat", bullets: ["Zagrożenie z zewnątrz", "Szukanie sojusznika", "Unia"] }),
  slideDraft("Dwa stany", { layout: "porownanie", bullets: ["Szlachta | Chłopi", "ma prawa | nie ma praw"] }),
  slideDraft("Źródło", { layout: "cytat", bullets: ["Nic o nas bez nas.", "źródło: konstytucja nihil novi, 1505", "O kim mowa?"] }),
  slideDraft("Quiz", { layout: "pytanie", bullets: ["Kiedy zawarto unię lubelską?", "1385", "✓ 1569"] }),
  slideDraft("Podsumowanie"),
]);

describe("filmik z prezentacji", () => {
  it("każdy układ slajdu ma swoją scenę, w kolejności slajdów", () => {
    const list = scenesFromPresentation(DECK);
    expect(list.map((s) => [s.slide, s.spec.kind])).toEqual([
      [1, "plansza"],
      [2, "os-czasu"],
      [3, "schemat"],
      [4, "punkty"],
      [4, "punkty"],
      [5, "plansza"],
      [5, "plansza"],
      [6, "pytanie"],
      [7, "punkty"],
    ]);
    expect(list[7].spec).toMatchObject({ kind: "pytanie", answer: 1 });
    expect(list[5].spec).toMatchObject({ title: "„Nic o nas bez nas.”", subtitle: "konstytucja nihil novi, 1505" });
  });

  it("od razu da się go obejrzeć, a każda scena ma działający kod", () => {
    const v = videoFromPresentation({ ...DECK, theme: "atrament" }, ids(), 5);
    const s = ops.summary(v);
    expect(s).toMatchObject({ storyboard: 9, kept: 9, pending: 0, missing: 0, stale: 0, invalid: 0 });
    expect(ops.film(v)).toHaveLength(9);
    expect(v).toMatchObject({ theme: "atrament", stage: "scenes", subject: "biologia", fromPresentation: { id: "p1" }, createdAt: 5 });
    expect(new Set([...v.storyboard, ...v.scenes].map((x) => x.id)).size).toBe(18);
  });

  it("slajdy bez decyzji nie trafiają do filmiku", () => {
    const p = pres.undoSlideDecision(DECK, "s1");
    expect(scenesFromPresentation(p).map((s) => s.title)).not.toContain("Przyczyny");
  });

  it("scena z uwagą kontroli czeka na decyzję zamiast wejść do filmiku po cichu", () => {
    const v = videoFromPresentation(accepted([slideDraft("Daty", { layout: "os-czasu", bullets: ["1795 | III rozbiór", "1772 | I rozbiór"] })]), ids(), 1);
    expect(v.scenes.map((s) => s.decision)).toEqual(["accepted", "pending"]);
  });

  it("przy długich slajdach nie ginie ani jedno słowo i zawsze zdąży się przeczytać", () => {
    const words = (n: number, k: number) => Array.from({ length: n }, (_, i) => `słowo${k}x${i}`).join(" ");
    const drafts: SlideDraft[] = [
      slideDraft("Osiem długich punktów", { bullets: Array.from({ length: 8 }, (_, k) => words(12, k)) }),
      slideDraft("Jeden akapit", { bullets: [words(90, 20)] }),
      slideDraft("Długa oś", { layout: "os-czasu", bullets: Array.from({ length: 6 }, (_, k) => `${1500 + k} | ${words(14, 30 + k)}`) }),
      slideDraft("Długi schemat", { layout: "schemat", bullets: Array.from({ length: 6 }, (_, k) => words(11, 40 + k)) }),
      slideDraft("Długi cytat", { layout: "cytat", bullets: [words(80, 50), "źródło: autor"] }),
      slideDraft("Długie pytanie", { layout: "pytanie", bullets: [words(30, 60), words(12, 61), `✓ ${words(12, 62)}`] }),
      slideDraft("Porównanie", { layout: "porownanie", bullets: ["Lewa | Prawa", ...Array.from({ length: 6 }, (_, k) => `${words(9, 70 + k)} | ${words(9, 80 + k)}`)] }),
    ];
    const list = scenesFromPresentation(accepted(drafts));
    const shown = ` ${list.flatMap((s) => sceneTexts(s.spec)).join(" ")} `;
    for (const w of drafts.flatMap((d) => d.bullets.join(" ").match(/słowo\d+x\d+/g) ?? [])) expect(shown).toMatch(new RegExp(`${w}(?!\\d)`));
    for (const s of list) expect(readingTempo(s.spec).tooFast, s.title).toBe(false);
  });

  it("dziwne tytuły i znaki nie psują kodu sceny", () => {
    const p = accepted([
      slideDraft("tytuł: # - | bardzo długi ".repeat(6), { bullets: ["- myślnik", "# krzyżyk", "rodzaj: wykres", "a | b", "x\ny"] }),
      slideDraft("", { layout: "pytanie", bullets: ["?", "✓ a", "a"] }),
    ]);
    const v = videoFromPresentation({ ...p, title: "Bardzo długi tytuł prezentacji o wszystkim ".repeat(5), subject: "" }, ids(), 1);
    for (const s of v.scenes) expect(parseScene(s.draft.code), s.draft.code).toMatchObject({ ok: true });
  });
});
