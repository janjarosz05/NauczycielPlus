import { describe, expect, it } from "vitest";
import { draft, HISTORY_LESSON } from "./fixtures";
import { coverage, factInText, factsOf, groundTask, indexMaterial, quoteInText, sentencesOf, splitPassages } from "./material";

const idx = indexMaterial(HISTORY_LESSON)!;
const statuses = (checks: { status: string }[]) => checks.map((c) => c.status);

describe("fragmenty tekstu lekcji", () => {
  it("akapit to fragment, a tytuł bez kropki dołącza do akapitu pod nim", () => {
    const parts = splitPassages(HISTORY_LESSON);
    expect(parts).toHaveLength(4);
    expect(parts[0]).toMatch(/^Unia lubelska\. W 1569 r\. na sejmie/);
    expect(parts[3]).toMatch(/^Po śmierci Zygmunta Augusta/);
  });

  it("akapity w kolejnych liniach bez pustych linii (kopia ze strony) też są osobnymi fragmentami", () => {
    const oneLineEach = HISTORY_LESSON.replace(/\n\n/g, "\n");
    expect(splitPassages(oneLineEach)).toHaveLength(4);
  });

  it("krótkie wiersze z PDF łączą się w jeden akapit", () => {
    const pdf = "W 1569 r. na sejmie w Lublinie\nzawarto unię realną. Powstało\njedno państwo.";
    expect(splitPassages(pdf)).toEqual(["W 1569 r. na sejmie w Lublinie zawarto unię realną. Powstało jedno państwo."]);
  });

  it("długi akapit dzieli się na kawałki po kilka zdań", () => {
    const long = Array.from({ length: 12 }, (_, i) => `To jest zdanie numer ${i + 10} w bardzo długim akapicie z lekcji.`).join(" ");
    const parts = splitPassages(long);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.length <= 520)).toBe(true);
    expect(parts.join(" ")).toBe(long);
  });

  it("„r.” przed małą literą nie kończy zdania", () => {
    expect(sentencesOf("W 1569 r. na sejmie zawarto unię. Powstało jedno państwo.")).toEqual([
      "W 1569 r. na sejmie zawarto unię.",
      "Powstało jedno państwo.",
    ]);
  });

  it("pusty tekst to brak tekstu lekcji", () => {
    expect(indexMaterial("  \n ")).toBeNull();
    expect(indexMaterial(undefined)).toBeNull();
  });
});

describe("daty i nazwy", () => {
  it("wyłapuje lata, wieki i nazwy własne, ale nie pierwsze słowo zdania", () => {
    expect(factsOf("W 1573 r. królem został Henryk Walezy, a w XVI wieku Polska rosła.")).toEqual([
      "1573",
      "Henryk Walezy",
      "XVI",
      "Polska",
    ]);
    // Krótka odpowiedź: pierwsze słowo też się liczy.
    expect(factsOf("Stefan Batory", true)).toEqual(["Stefan Batory"]);
  });

  it("nazwa w innej formie gramatycznej jest w tekście", () => {
    expect(factInText("Henryka Walezego", idx)).toBe(true);
    expect(factInText("Litwy", idx)).toBe(true);
    expect(factInText("Rzeczypospolitej Obojga Narodów", idx)).toBe(true);
    // Podobny początek, ale inna osoba: Jagiełło to nie „dynastia Jagiellonów” z tekstu.
    expect(factInText("Władysław Jagiełło", idx)).toBe(false);
    expect(factInText("1573", idx)).toBe(true);
    expect(factInText("1574", idx)).toBe(false);
    expect(factInText("Stefan Batory", idx)).toBe(false);
  });
});

describe("skąd jest zadanie", () => {
  it("cytat od AI, który jest w tekście: zadanie ma swój fragment", () => {
    const g = groundTask(
      draft("Podaj nazwę państwa, które powstało po zawarciu unii lubelskiej.", {
        answer: "Rzeczpospolita Obojga Narodów",
        source: "Powstało jedno państwo, nazywane Rzecząpospolitą Obojga Narodów.",
      }),
      idx,
    );
    expect(g.passage?.index).toBe(0);
    expect(g.source).toBe("Powstało jedno państwo, nazywane Rzecząpospolitą Obojga Narodów.");
    expect(statuses(g.checks)).toEqual(["ok", "ok"]);
  });

  it("cytat z inną końcówką też się liczy", () => {
    expect(quoteInText("Powstało jedno państwo nazywane Rzeczpospolitą Obojga Narodów", idx).found).toBe(true);
  });

  it("cytat, którego nie ma w tekście, to problem", () => {
    const g = groundTask(
      draft("Gdzie zawarto unię?", { answer: "W Krakowie.", source: "Unię zawarto w Krakowie w roku 1570 po długich sporach." }),
      idx,
    );
    expect(g.checks[0]).toMatchObject({ status: "problem", ref: "source" });
    expect(g.checks[0].message).toContain("Unię zawarto w Krakowie");
  });

  it("bez cytatu logika sama znajduje fragment po wspólnych słowach", () => {
    const g = groundTask(draft("Co Litwa zachowała po unii: skarb, wojsko, urzędy czy prawo?", { answer: "Wszystko to." }), idx);
    expect(g.passage?.index).toBe(1);
    expect(g.source).toMatch(/^Oba państwa miały/);
    expect(g.checks.every((c) => c.ref !== "source")).toBe(true);
  });

  it("zadanie spoza tekstu: logika mówi, że nie widać, skąd jest", () => {
    const g = groundTask(draft("Kto odkrył Amerykę?", { answer: "Krzysztof Kolumb" }), idx);
    expect(g.passage).toBeNull();
    expect(g.checks.map((c) => c.message)).toEqual([
      "Nie widać, z którego fragmentu tekstu lekcji jest to zadanie. Sprawdź, czy nie wykracza poza lekcję.",
      "W tekście lekcji nie ma: Amerykę, Krzysztof Kolumb. Sprawdź, czy to się zgadza.",
    ]);
  });

  it("data albo nazwisko spoza tekstu w kluczu zadania zamkniętego: do sprawdzenia", () => {
    const task = (answer: string) =>
      draft("Kto został królem w 1573 r.?", { type: "zamkniete", options: ["Henryk Walezy", "Stefan Batory", "Zygmunt III Waza", "Jan Kazimierz"], answer });
    const good = groundTask(task("A"), idx);
    expect(statuses(good.checks)).not.toContain("unverified");
    const bad = groundTask(task("B"), idx);
    expect(bad.checks.find((c) => c.status === "unverified")?.message).toBe(
      "W tekście lekcji nie ma: Stefan Batory. Sprawdź, czy to się zgadza.",
    );
  });

  it("rok, którego nie ma w tekście, w treści zadania: do sprawdzenia", () => {
    const g = groundTask(draft("Wyjaśnij, dlaczego w 1574 r. szlachta wybrała króla w wolnej elekcji.", { answer: "…" }), idx);
    expect(g.checks.find((c) => c.status === "unverified")?.message).toContain("1574");
  });

  it("zdanie „fałsz” celowo ma błąd: jego daty nie są zgłaszane", () => {
    const g = groundTask(
      draft("W 1579 r. na sejmie w Lublinie zawarto unię realną.", { type: "prawda-falsz", answer: "Fałsz" }),
      idx,
    );
    expect(statuses(g.checks)).not.toContain("unverified");
    expect(g.passage?.index).toBe(0);
  });
});

describe("pokrycie lekcji", () => {
  it("liczy fragmenty z zadaniami i pokazuje te bez zadań", () => {
    const c = coverage(
      [
        draft("Kiedy zawarto unię lubelską?", { answer: "1569", source: "W 1569 r. na sejmie w Lublinie Korona Królestwa Polskiego i Wielkie Księstwo Litewskie zawarły unię realną." }),
        draft("Kto został królem w 1573 r. po wolnej elekcji?", { answer: "Henryk Walezy" }),
      ],
      idx,
    );
    expect(c.covered).toBe(2);
    expect(c.uncovered.map((p) => p.index)).toEqual([1, 2]);
  });
});
