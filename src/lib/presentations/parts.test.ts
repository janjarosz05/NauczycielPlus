/** Operacje edytora slajdu: treść, kolejność i wygląd muszą zawsze iść razem, a zapis po otwarciu nic nie zmienia. */
import { describe, expect, it } from "vitest";
import { THEMES } from "../themes";
import type { SlideDraft, SlideExtra } from "../types";
import { checkSlide } from "./check";
import { sameDraft } from "./ops";
import {
  addExtra, addToList, canRemove, closeSlide, dragExtra, freeSpot, keepOnSlide, missingIn, moveInList, openSlide, partsOf, pasteLines, readPart,
  removePart, replaceBody, resizePart, setLayout, setLook, snap, straighten, toggleAnswer, writePart, overlap,
} from "./parts";
import { bodyArea, drawnText, drawSlide, SLIDE_H, SLIDE_W, takenAreas } from "./shapes";

const T = THEMES[0];
const draft = (bullets: string[], layout?: SlideDraft["layout"], more: Partial<SlideDraft> = {}): SlideDraft => ({
  title: "Tytuł", bullets, notes: "", rationale: "bo tak", ...(layout ? { layout } : {}), ...more,
});
const SLIDES: Record<string, SlideDraft> = {
  punkty: draft(["raz", "dwa", "trzy"]),
  "os-czasu": draft(["1385 | Krewo", "1410 | Grunwald", "1569 | Lublin"], "os-czasu"),
  schemat: draft(["przyczyna", "skutek", "dalszy skutek"], "schemat"),
  porownanie: draft(["Przed | Po", "a | b", "c | d", "e | f"], "porownanie"),
  cytat: draft(["Naród i my", "źródło: list, 1791", "Kto to pisze?"], "cytat"),
  pytanie: draft(["Kiedy?", "1385", "✓ 1569", "1795"], "pytanie"),
};
const frame: SlideExtra = { id: "r", kind: "ramka", x: 5, y: 3, w: 3, h: 1, text: "Uwaga" };
const arrow: SlideExtra = { id: "s", kind: "strzalka", x1: 2, y1: 2, x2: 4, y2: 3 };

describe("otwarcie i zapis", () => {
  it.each(Object.entries(SLIDES))("%s: otwarcie i zapis bez zmian daje ten sam slajd", (_, d) => {
    const doc = openSlide(d);
    expect(closeSlide(doc, d)).toEqual(d);
    expect(missingIn(doc)).toBe("");
  });

  it("każdy element da się odczytać i zmienić, a reszta zostaje", () => {
    for (const d of Object.values(SLIDES)) {
      const doc = openSlide({ ...d, extras: [frame] });
      for (const part of partsOf(doc)) {
        const next = writePart(doc, part, "zmiana");
        expect(readPart(next, part), part).toBe("zmiana");
        for (const other of partsOf(doc).filter((p) => p !== part)) expect(readPart(next, other), `${part} -> ${other}`).toBe(readPart(doc, other));
      }
    }
  });

  it("puste punkty i pusty dołożony tekst znikają przy zapisie, a wygląd zostaje przy swojej treści", () => {
    let doc = openSlide(SLIDES.punkty);
    doc = setLook(doc, "item:2", { bold: true });
    doc = writePart(doc, "item:0", "  ");
    doc = addExtra(doc, "tekst", "t", [], bodyArea(T))!.doc;
    const saved = closeSlide(doc, SLIDES.punkty);
    expect(saved.bullets).toEqual(["dwa", "trzy"]);
    expect(saved.looks).toEqual({ "item:1": { bold: true } });
    expect(saved.extras).toBeUndefined();
  });

  it("zmiana samego wyglądu to też zmiana, a cofnięta przestaje nią być", () => {
    const d = SLIDES.punkty;
    const bold = closeSlide(setLook(openSlide(d), "title", { italic: true }), d);
    expect(sameDraft(bold, d)).toBe(false);
    const back = closeSlide(setLook(openSlide(bold), "title", { italic: undefined }), bold);
    expect(sameDraft(back, d)).toBe(true);
    expect(sameDraft({ ...d, bullets: [" raz ", "dwa", "trzy"], layout: "punkty" }, d)).toBe(true);
  });
});

describe("listy", () => {
  it("przestawienie przenosi treść, wygląd i zaznaczenie", () => {
    const doc = setLook(openSlide(SLIDES["os-czasu"]), "event:0:date", { scale: 1.2 });
    const next = moveInList(doc, "event:0:label", 1)!;
    expect(next.select).toBe("event:1:label");
    expect(readPart(next.doc, "event:1:date")).toBe("1385");
    expect(next.doc.looks).toEqual({ "event:1:date": { scale: 1.2 } });
    expect(moveInList(doc, "event:0:date", -1)).toBeNull();
    expect(moveInList(doc, "title", 1)).toBeNull();
  });

  it("dołożenie i usunięcie w środku nie gubi poprawnej odpowiedzi", () => {
    const doc = openSlide(SLIDES.pytanie);
    const more = addToList(doc, "option:0")!;
    expect(more.select).toBe("option:1");
    expect(more.doc.body).toMatchObject({ options: ["1385", "", "1569", "1795"], answer: 2 });
    expect(addToList(more.doc, "option:0")).toBeNull();
    expect(removePart(doc, "option:0").doc.body).toMatchObject({ options: ["1569", "1795"], answer: 0 });
    expect(removePart(doc, "option:1").doc.body).toMatchObject({ options: ["1385", "1795"], answer: -1 });
  });

  it("jedna odpowiedź to nie wybór: pytanie staje się otwarte, a pierwsza odpowiedź przychodzi z drugą", () => {
    const two = removePart(openSlide(SLIDES.pytanie), "option:0").doc;
    const open = removePart(two, "option:0");
    expect(open.doc.body).toMatchObject({ options: [], answer: -1 });
    expect(open.select).toBe("question");
    expect(addToList(open.doc)!.doc.body).toMatchObject({ options: ["", ""] });
  });

  it("czego układ potrzebuje, to usunięcie tylko czyści", () => {
    const two = openSlide(draft(["a", "b"], "schemat"));
    expect(canRemove(two, "item:0")).toBe(false);
    expect(removePart(two, "item:0").doc.body).toMatchObject({ items: ["", "b"] });
    expect(removePart(two, "title").doc.title).toBe("");
  });

  it("wklejone linie stają się kolejnymi punktami, aż do limitu", () => {
    const { doc, select } = pasteLines(openSlide(SLIDES.schemat), "item:2", ["x", "y", "z", "w", "za dużo"]);
    expect(doc.body).toMatchObject({ items: ["przyczyna", "skutek", "x", "y", "z", "w"] });
    expect(select).toBe("item:5");
  });

  it("wiersz usunięty w polach formularza nie przesuwa wyglądu na sąsiada", () => {
    const doc = setLook(openSlide(SLIDES.porownanie), "row:2:1", { bold: true });
    const body = { ...doc.body, rows: [["a", "b"], ["e", "f"]] } as typeof doc.body;
    expect(replaceBody(doc, body).looks).toEqual({ "row:1:1": { bold: true } });
    const typed = { ...doc.body, rows: [["a", "b"], ["c", "d"], ["e", "fg"]] } as typeof doc.body;
    expect(replaceBody(doc, typed).looks).toEqual(doc.looks);
  });
});

describe("układ i wygląd", () => {
  it("zmiana układu przenosi treść, a powrót oddaje ją razem z wyglądem", () => {
    let doc = openSlide({ ...SLIDES.punkty, extras: [frame] });
    doc = setLook(setLook(doc, "item:1", { bold: true }), "title", { italic: true });
    const quiz = setLayout(doc, "pytanie");
    expect(quiz.body).toMatchObject({ question: "raz", options: ["dwa", "trzy"] });
    expect(quiz.looks).toEqual({ title: { italic: true } });
    expect(quiz.extras).toEqual([frame]);
    const back = setLayout(toggleAnswer(quiz, "option:0"), "punkty");
    expect(back.body).toEqual(doc.body);
    expect(back.looks).toEqual(doc.looks);
    expect(setLayout(back, "pytanie").body).toMatchObject({ answer: 0 });
  });

  it("pusta oś i pusty schemat od razu mają dwa miejsca do kliknięcia", () => {
    const empty = openSlide(draft([]));
    expect(partsOf(empty)).toEqual(["title", "item:0"]);
    expect(partsOf(setLayout(empty, "os-czasu"))).toHaveLength(5);
    expect(partsOf(setLayout(empty, "schemat"))).toHaveLength(3);
    expect(missingIn(setLayout(empty, "os-czasu"))).not.toBe("");
  });

  it("powiększanie zatrzymuje się, gdy tekst już się nie mieści, i zawsze daje czytelny rozmiar", () => {
    for (const theme of THEMES) {
      for (const d of Object.values(SLIDES)) {
        for (const part of partsOf(openSlide(d))) {
          let doc = openSlide(d);
          let last = drawnText(drawSlide(doc, theme), part)!.size;
          for (let i = 0; i < 20; i++) {
            const next = resizePart(doc, part, 1, theme);
            if (!next) break;
            const size = drawnText(drawSlide(next, theme), part)!.size;
            expect(size).toBeGreaterThan(last);
            [doc, last] = [next, size];
          }
          expect(drawSlide(doc, theme).overflow, `${theme.id} ${part}`).toBe(false);
          while (resizePart(doc, part, -1, theme)) doc = resizePart(doc, part, -1, theme)!;
          expect(drawnText(drawSlide(doc, theme), part)!.size).toBeGreaterThanOrEqual(14);
        }
      }
    }
  });

  it("w każdym motywie do wyboru są tylko kolory czytelne na danym tle", () => {
    for (const theme of THEMES) {
      const doc = openSlide(SLIDES.porownanie);
      const colors = (part: string) => drawnText(drawSlide(doc, theme), part)!.colors!;
      expect(colors("head:left")).toEqual([]);
      expect(colors("row:0:0")).toContain("ink");
      const marked = drawnText(drawSlide(setLook(doc, "row:0:0", { mark: true, color: "accent" }), theme), "row:0:0")!;
      expect([marked.mark, marked.color]).toEqual([theme.colors.accentSoft, theme.colors.ink]);
    }
  });
});

describe("własne elementy", () => {
  it("nie wychodzą poza slajd, nawet gdy ktoś ciągnie je daleko", () => {
    for (const grip of ["move", "width", "size", "start", "end"] as const) {
      for (const [dx, dy] of [[99, 99], [-99, -99], [99, -99], [0.013, 0]]) {
        const f = dragExtra(frame, grip, dx, dy) as Extract<SlideExtra, { kind: "ramka" }>;
        expect(f.x).toBeGreaterThanOrEqual(0);
        expect(f.x + f.w).toBeLessThanOrEqual(SLIDE_W + 0.01);
        expect(f.y + f.h).toBeLessThanOrEqual(SLIDE_H + 0.01);
        expect(Math.min(f.w, f.h)).toBeGreaterThanOrEqual(0.6);
        const a = dragExtra(arrow, grip, dx, dy) as Extract<SlideExtra, { kind: "strzalka" }>;
        for (const v of [a.x1, a.x2]) expect(v >= 0 && v <= SLIDE_W + 0.01).toBe(true);
        for (const v of [a.y1, a.y2]) expect(v >= 0 && v <= SLIDE_H).toBe(true);
      }
    }
  });

  it("cała strzałka zachowuje kierunek przy krawędzi, a prawie pozioma się prostuje", () => {
    expect(dragExtra(arrow, "move", -99, 0)).toMatchObject({ x1: 0, x2: 2, y1: 2, y2: 3 });
    expect(straighten({ ...arrow, y2: 2.08 }, "end")).toMatchObject({ y1: 2, y2: 2 });
    expect(straighten(arrow, "end")).toEqual(arrow);
  });

  it("przyciąganie do środka i marginesu pokazuje linię", () => {
    const area = bodyArea(T);
    const near = { ...frame, x: SLIDE_W / 2 - 1.5 + 0.06, y: 4.4 } as SlideExtra;
    const s = snap(near, 1, area);
    expect(s.guides).toEqual({ x: SLIDE_W / 2 });
    expect((s.extra as typeof frame & { x: number }).x).toBeCloseTo(SLIDE_W / 2 - 1.5, 1);
    expect(snap({ ...frame, x: 3.3, y: 4.4 } as SlideExtra, 1, area).guides).toEqual({});
  });

  it("nowy element ląduje w wolnym miejscu, a zasłaniający treść jest zgłoszony", () => {
    for (const theme of THEMES) {
      for (const d of [SLIDES.punkty, SLIDES["os-czasu"], SLIDES.cytat]) {
        const drawing = drawSlide(openSlide(d), theme);
        const { x, y } = freeSpot(3.4, 1.2, takenAreas(drawing), bodyArea(theme));
        const covered = takenAreas(drawing).reduce((sum, t) => sum + overlap({ x, y, w: 3.4, h: 1.2 }, t), 0);
        expect(covered, `${theme.id} ${d.layout}`).toBeLessThan(0.05);
      }
    }
    const says = (extra: SlideExtra) => checkSlide({ ...SLIDES.punkty, extras: [extra] }, T).some((c) => c.message.includes("zasłania"));
    expect(says({ ...frame, x: 0.8, y: 1.7 } as SlideExtra)).toBe(true);
    expect(says({ ...frame, x: 9, y: 5 } as SlideExtra)).toBe(false);
  });

  it("na slajdzie mieści się najwyżej 12 własnych elementów", () => {
    let doc = openSlide(SLIDES.punkty);
    for (let i = 0; i < 12; i++) doc = addExtra(doc, "strzalka", `s${i}`, [], bodyArea(T))!.doc;
    expect(addExtra(doc, "tekst", "x", [], bodyArea(T))).toBeNull();
    expect(keepOnSlide(doc.extras[0])).toEqual(doc.extras[0]);
  });
});
