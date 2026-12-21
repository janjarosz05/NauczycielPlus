import { describe, expect, it } from "vitest";
import { DEFAULT_THEME } from "../themes";
import type { SlideLayout } from "../types";
import { checkSlide } from "./check";
import { slideDraft } from "./fixtures";
import { answerNote, convertBody, LAYOUT_IDS, missingFor, readSlide, writeSlide, type SlideBody } from "./layouts";
import * as ops from "./ops";
import { samplePresentation } from "./fixtures";

const GOOD: Record<SlideLayout, string[]> = {
  punkty: ["Pierwszy", "Drugi z |x| > 2"],
  "os-czasu": ["966 | Chrzest Polski", "1025 | Koronacja Bolesława Chrobrego"],
  schemat: ["Zagrożenie ze strony Moskwy", "Unia realna"],
  porownanie: ["Szlachta | Mieszczanie", "ma prawo głosu | nie ma prawa głosu", "| płaci podatki"],
  cytat: ["Wszelka władza bierze początek z woli narodu.", "źródło: Konstytucja 3 maja, 1791", "Kogo uważano za naród?"],
  pytanie: ["Kiedy zawarto unię lubelską?", "1385", "✓ 1569", "1791"],
};

describe("układy slajdu", () => {
  it.each(LAYOUT_IDS)("%s: odczyt i zapis wracają do tych samych linii", (layout) => {
    const body = readSlide({ layout, bullets: GOOD[layout] });
    expect(body.layout).toBe(layout);
    expect(missingFor(body)).toBe("");
    expect(readSlide({ layout, bullets: writeSlide(body) })).toEqual(body);
  });

  it("slajd zapisany bez układu to zwykłe punkty, bez zmian w tekście", () => {
    expect(readSlide({ bullets: ["Funkcja |x|", " ", "✓ zrobione"] })).toEqual({ layout: "punkty", items: ["Funkcja |x|", "✓ zrobione"] });
  });

  it.each<[SlideLayout, string[], string[]]>([
    ["os-czasu", ["966 | Chrzest Polski", "bez daty"], ["966: Chrzest Polski", "bez daty"]],
    ["os-czasu", ["966 | Chrzest Polski"], ["966: Chrzest Polski"]],
    ["os-czasu", Array.from({ length: 7 }, (_, i) => `${900 + i} | x`), Array.from({ length: 7 }, (_, i) => `${900 + i}: x`)],
    ["schemat", ["Tylko jeden etap"], ["Tylko jeden etap"]],
    ["porownanie", ["Szlachta | Mieszczanie", "bez kreski"], ["Szlachta: Mieszczanie", "bez kreski"]],
    ["pytanie", ["Kiedy?", "✓ 1569"], ["Kiedy?", "1569"]],
  ])("%s: źle zapisana treść pokazuje się jako punkty i nic nie ginie", (layout, bullets, items) => {
    expect(readSlide({ layout, bullets })).toEqual({ layout: "punkty", items });
  });

  it("cytat działa bez źródła i bez pytania", () => {
    expect(readSlide({ layout: "cytat", bullets: ["Sam cytat"] })).toEqual({ layout: "cytat", quote: "Sam cytat", source: "", question: "" });
    const b: SlideBody = { layout: "cytat", quote: "Cytat", source: "", question: "Co z tego wynika?" };
    expect(readSlide({ layout: "cytat", bullets: writeSlide(b) })).toEqual(b);
  });

  it("zmiana układu przenosi treść: daty z punktów trafiają na oś", () => {
    const from = readSlide({ bullets: ["1569 – unia lubelska", "1573: pierwsza wolna elekcja", "W 1587 roku wybór Zygmunta III", "coś bez daty"] });
    expect(convertBody(from, "os-czasu")).toEqual({
      layout: "os-czasu",
      events: [
        { date: "1569", label: "unia lubelska" },
        { date: "1573", label: "pierwsza wolna elekcja" },
        { date: "1587", label: "wybór Zygmunta III" },
        { date: "", label: "coś bez daty" },
      ],
    });
    expect(missingFor(convertBody(from, "os-czasu"))).toBe("Każde wydarzenie potrzebuje daty i opisu.");
  });

  it("z każdego układu da się przejść na każdy inny i żadne słowo nie ginie", () => {
    const words = (s: string) => s.match(/[\p{L}\p{N}]{3,}/gu) ?? [];
    for (const a of LAYOUT_IDS)
      for (const b of LAYOUT_IDS) {
        if (a === b) continue;
        const to = convertBody(readSlide({ layout: a, bullets: GOOD[a] }), b);
        expect(to.layout).toBe(b);
        const text = JSON.stringify(to);
        for (const w of words(GOOD[a].join(" ").replace("źródło: ", ""))) expect(text, `${a} -> ${b}`).toContain(w);
      }
  });

  it("klucz pytania jest tekstem do notatek", () => {
    expect(answerNote(readSlide({ layout: "pytanie", bullets: GOOD.pytanie }))).toBe("Poprawna odpowiedź: B. 1569");
    expect(answerNote(readSlide({ layout: "pytanie", bullets: ["Co o tym myślicie?"] }))).toBe("");
  });

  it("powrót do układu od AI to znów wersja zaakceptowana, a sam inny układ to poprawka", () => {
    let p = ops.approveOutline(samplePresentation());
    const draft = slideDraft("Wstęp", { layout: "schemat", bullets: GOOD.schemat });
    p = ops.addSlide(p, ops.newSlideProposal("s1", "o1", draft));
    p = ops.saveSlideEdit(p, "s1", { ...draft, layout: undefined });
    expect(p.slides[0].decision).toBe("edited");
    p = ops.saveSlideEdit(p, "s1", { title: draft.title, bullets: draft.bullets, notes: draft.notes, rationale: "", layout: "schemat" });
    expect(p.slides[0].decision).toBe("accepted");
  });
});

describe("kontrola slajdu", () => {
  const check = (layout: SlideLayout, bullets: string[], context = "") => checkSlide(slideDraft("T", { layout, bullets }), DEFAULT_THEME, context);
  const status = (list: ReturnType<typeof check>) => list.map((c) => c.status);

  it("oś czasu: łapie daty nie po kolei, a dobrej kolejności nie nazywa prawdą", () => {
    expect(status(check("os-czasu", ["1795 | III rozbiór", "1772 | I rozbiór"]))).toContain("problem");
    const ok = check("os-czasu", GOOD["os-czasu"]);
    expect(status(ok)).toEqual(["ok", "unverified"]);
  });

  it("pytanie: liczy rachunki i przypomina o niezaznaczonej odpowiedzi", () => {
    expect(status(check("pytanie", ["Ile to jest 12 · 3?", "✓ 34", "36"]))).toEqual(["problem"]);
    expect(check("pytanie", ["Kiedy?", "1385", "1569"])[0].message).toContain("Żadna odpowiedź nie jest zaznaczona");
    expect(check("pytanie", ["Co o tym myślicie?"])).toEqual([]);
  });

  it("cytat: ostrzega przed zmyślonym, a potwierdza tylko ten z ustawień prezentacji", () => {
    expect(check("cytat", GOOD.cytat)[0]).toMatchObject({ status: "unverified" });
    expect(check("cytat", GOOD.cytat, "Omów fragment: „Wszelka władza bierze początek z woli narodu”.")[0]).toMatchObject({ status: "ok" });
  });

  it("za dużo tekstu to problem, a zwykłe punkty zostają bez uwag", () => {
    const long = "bardzo długi opis wydarzenia, który nigdy się nie kończy ".repeat(8);
    expect(status(check("os-czasu", Array.from({ length: 6 }, (_, i) => `${1700 + i} | ${long}`)))).toContain("problem");
    expect(check("punkty", ["a", "b"])).toEqual([]);
  });
});
