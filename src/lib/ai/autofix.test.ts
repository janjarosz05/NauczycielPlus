import { describe, expect, it } from "vitest";
import { describeAutoFix, feedbackText, withAutoFix, type Issue } from "./autofix";
import { AIError } from "./errors";
import type { AutoFixReport } from "../types";
import type { RejectionFeedback } from "./provider";

const form = (message: string): Issue => ({ severity: "form", message });
const content = (message: string): Issue => ({ severity: "content", message });

/** Udawane AI: oddaje kolejne wersje z listy i zapamiętuje, co dostało. */
function scripted(versions: (string | Error)[]) {
  const calls: RejectionFeedback<string>[][] = [];
  return {
    calls,
    propose: async (feedback: RejectionFeedback<string>[]) => {
      calls.push(feedback.map((f) => ({ ...f })));
      const v = versions[calls.length - 1];
      if (v instanceof Error) throw v;
      return v;
    },
  };
}

/** Kontrola z tabelki: wersja -> uwagi. */
const inspector = (table: Record<string, Issue[]>) => (draft: string) => table[draft] ?? [];

describe("pętla poprawek", () => {
  it("gdy pierwsza wersja przechodzi kontrolę, AI nie jest pytane drugi raz", async () => {
    const ai = scripted(["dobra"]);
    const result = await withAutoFix({ propose: ai.propose, inspect: inspector({}) });
    expect(ai.calls).toHaveLength(1);
    expect(result.draft).toBe("dobra");
    expect(result.issues).toEqual([]);
    expect(result.report).toEqual({ rounds: 0, sent: [], shown: "first", remaining: 0 });
  });

  it("odsyła uwagi do AI, oznaczone jako automatyczne, i pokazuje poprawioną wersję", async () => {
    const ai = scripted(["zła", "poprawiona"]);
    const fixing: Issue[][] = [];
    const result = await withAutoFix({
      propose: ai.propose,
      inspect: inspector({ zła: [content("Punkt nie leży na wykresie.")] }),
      onFixing: (issues) => fixing.push(issues),
    });
    expect(ai.calls).toHaveLength(2);
    expect(ai.calls[0]).toEqual([]);
    expect(ai.calls[1]).toEqual([
      { draft: "zła", reason: feedbackText([content("Punkt nie leży na wykresie.")]), auto: true },
    ]);
    expect(ai.calls[1][0].reason).toContain("- Punkt nie leży na wykresie.");
    expect(fixing).toEqual([[content("Punkt nie leży na wykresie.")]]);
    expect(result.draft).toBe("poprawiona");
    expect(result.report).toEqual({ rounds: 1, sent: ["Punkt nie leży na wykresie."], shown: "fixed", remaining: 0 });
  });

  it("poprawia najwyżej raz, nawet gdy poprawka dalej ma uwagi", async () => {
    const ai = scripted(["zła", "trochę lepsza", "nigdy nie zapytana"]);
    const result = await withAutoFix({
      propose: ai.propose,
      inspect: inspector({ zła: [content("a"), content("b")], "trochę lepsza": [content("b")] }),
    });
    expect(ai.calls).toHaveLength(2);
    expect(result.draft).toBe("trochę lepsza");
    expect(result.issues).toEqual([content("b")]);
    expect(result.report).toMatchObject({ rounds: 1, sent: ["a", "b"], shown: "fixed", remaining: 1 });
  });

  it("gdy poprawka wyszła gorzej, nauczyciel dostaje pierwszą wersję", async () => {
    const ai = scripted(["z uwagą", "nie do pokazania"]);
    const result = await withAutoFix({
      propose: ai.propose,
      inspect: inspector({ "z uwagą": [content("a"), content("b")], "nie do pokazania": [form("Linia 2: zły czas")] }),
    });
    // Jeden błąd formy jest gorszy niż dwie uwagi do treści: takiej sceny w ogóle nie widać.
    expect(result.draft).toBe("z uwagą");
    expect(result.issues).toHaveLength(2);
    expect(result.report).toMatchObject({ rounds: 1, shown: "first", remaining: 2 });
  });

  it("przy remisie wygrywa poprawiona wersja", async () => {
    const ai = scripted(["pierwsza", "druga"]);
    const result = await withAutoFix({
      propose: ai.propose,
      inspect: inspector({ pierwsza: [content("a")], druga: [content("c")] }),
    });
    expect(result.draft).toBe("druga");
    expect(result.report).toMatchObject({ shown: "fixed", remaining: 1 });
  });

  it("błąd AI przy poprawce nie gubi pierwszej wersji", async () => {
    const ai = scripted(["z uwagą", new AIError("network")]);
    const result = await withAutoFix({ propose: ai.propose, inspect: inspector({ "z uwagą": [content("a")] }) });
    expect(result.draft).toBe("z uwagą");
    expect(result.report).toEqual({
      rounds: 0,
      sent: ["a"],
      shown: "first",
      remaining: 1,
      fixError: "Brak połączenia z AI. Sprawdź internet i spróbuj jeszcze raz.",
    });
  });

  it("błąd AI przy pierwszej wersji leci dalej, bo nie ma czego pokazać", async () => {
    const ai = scripted([new AIError("limit")]);
    await expect(withAutoFix({ propose: ai.propose, inspect: inspector({}) })).rejects.toBeInstanceOf(AIError);
  });

  it("z maxRounds: 0 tylko sprawdza i niczego nie odsyła", async () => {
    const ai = scripted(["z uwagą"]);
    const result = await withAutoFix({ propose: ai.propose, inspect: inspector({ "z uwagą": [content("a")] }), maxRounds: 0 });
    expect(ai.calls).toHaveLength(1);
    expect(result.report).toEqual({ rounds: 0, sent: ["a"], shown: "first", remaining: 1 });
  });
});

describe("raport pętli słowami", () => {
  const base: AutoFixReport = { rounds: 1, sent: ["a", "b"], shown: "fixed", remaining: 0 };

  it("mówi, że AI poprawiło i że kontrola nie ma już uwag", () => {
    const text = describeAutoFix(base);
    expect(text.tone).toBe("ok");
    expect(text.lead).toBe("AI poprawiło scenę po uwagach automatycznej kontroli.");
    expect(text.rest).toContain("Kontrola miała 2 uwagi do pierwszej wersji, a do poprawionej nie ma żadnej.");
    expect(text.rest).toContain("resztę oceń samodzielnie");
  });

  it("nie udaje, że jest dobrze, gdy uwagi zostały", () => {
    const text = describeAutoFix({ ...base, sent: ["a", "b", "c", "d", "e"], remaining: 1 });
    expect(text.tone).toBe("warn");
    expect(text.lead).toBe("AI poprawiło scenę raz, ale nie wszystko.");
    expect(text.rest).toContain("miała 5 uwag do pierwszej wersji, a do poprawionej ma jeszcze 1");
  });

  it("mówi, którą wersję widać, gdy poprawka wyszła gorzej albo nie przyszła", () => {
    const worse = describeAutoFix({ ...base, shown: "first", remaining: 2 });
    expect(worse.tone).toBe("warn");
    expect(worse.lead).toBe("Poprawka AI wyszła gorzej, więc widzisz pierwszą wersję.");

    const failed = describeAutoFix({ rounds: 0, sent: ["a"], shown: "first", remaining: 1, fixError: "Brak połączenia z AI." });
    expect(failed.tone).toBe("warn");
    expect(failed.lead).toBe("AI nie odpowiedziało na prośbę o poprawkę.");
    expect(failed.rest).toContain("miała 1 uwagę do tej wersji");
    expect(failed.rest).toContain("Widzisz pierwszą wersję");
  });
});
