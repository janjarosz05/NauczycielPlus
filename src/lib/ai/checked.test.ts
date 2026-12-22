import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE } from "../profile";
import type { SceneDraft } from "../types";
import { inspectScene, proposeCheckedScene } from "./checked";
import { mockScene, mockSceneFix, mockStoryboard, spoilScene } from "./mockVideo";
import type { ProposeSceneInput } from "./provider";

const GRAPH = "rodzaj: wykres\nczas: 12\nfunkcja: 2x + 1\nx: -5..5\npunkt: 0; 1 | przecięcie z osią y";

describe("kontrola sceny", () => {
  it("nie ma uwag do poprawnej sceny", () => {
    expect(inspectScene(GRAPH, { kind: "wykres" })).toEqual([]);
  });

  it("błędy parsera to uwagi do formy, z numerem linii", () => {
    const issues = inspectScene(GRAPH.replace("czas: 12", "czas: 1"));
    expect(issues).toEqual([{ severity: "form", message: "Linia 2: Czas sceny to od 2 do 30 sekund." }]);
  });

  it("problemy strażnika prawdy to uwagi do treści", () => {
    const issues = inspectScene(GRAPH.replace("punkt: 0; 1", "punkt: 0; 2"));
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe("content");
    expect(issues[0].message).toContain("nie leży na wykresie");
  });

  it("zgłasza inny rodzaj sceny niż w scenariuszu i za szybkie tempo czytania", () => {
    const code = "rodzaj: plansza\nczas: 3\ntytuł: Fotosynteza, czyli jak rośliny wytwarzają pokarm\npodtytuł: biologia dla klasy siódmej";
    const issues = inspectScene(code, { kind: "punkty" });
    expect(issues.map((i) => i.severity)).toEqual(["content", "content"]);
    expect(issues[0].message).toBe("Scenariusz przewiduje scenę rodzaju „Lista punktów”, a kod opisuje rodzaj „Plansza tytułowa”.");
    expect(issues[1].message).toContain("Za szybko do czytania: 10 słów w 3 s");
    expect(issues[1].message).toContain("co najmniej 4 s");
  });

  it("tego, czego logika nie umie sprawdzić, nie odsyła do AI", () => {
    // Punkty to zwykły tekst: strażnik mówi „sprawdź samodzielnie”, ale to nie jest uwaga do poprawki.
    expect(inspectScene("rodzaj: punkty\nczas: 10\ntytuł: Pojęcia\n- Stolicą Polski jest Kraków", { kind: "punkty" })).toEqual([]);
  });
});

const TOPICS: [string, string][] = [
  ["matematyka", "funkcja liniowa"],
  ["matematyka", "funkcja kwadratowa"],
  ["matematyka", "sinus i cosinus"],
  ["historia", "pierwsi Piastowie"],
  ["biologia", "fotosynteza"],
];

/** Wszystkie sceny udawanego AI dla kilku tematów, w czterech wariantach. */
function eachMockScene(fn: (input: ProposeSceneInput, draft: SceneDraft, where: string) => void) {
  for (const [subject, topic] of TOPICS) {
    const profile = { ...DEFAULT_PROFILE, subject };
    const storyboard = mockStoryboard({ topic, count: 10, profile });
    storyboard.forEach((item, index) => {
      for (const variant of [0, 1, 2, 3]) {
        const input = { topic, item, storyboard, index, profile };
        fn(input, mockScene(input, variant), `${topic} / ${item.kind} / ${variant}`);
      }
    });
  }
}

describe("niedbałe udawane AI i jego poprawka", () => {
  it("zwykła scena udawanego AI przechodzi kontrolę bez uwag", () => {
    eachMockScene((input, draft, where) => {
      expect(inspectScene(draft.code, input.item), `${where}\n${draft.code}`).toEqual([]);
    });
  });

  it("niedbała wersja zawsze ma uwagi, a poprawka zawsze je usuwa i nie rusza reszty", () => {
    const seen = new Set<string>();
    eachMockScene((input, draft, where) => {
      const spoiled = spoilScene(draft);
      const issues = inspectScene(spoiled.code, input.item);
      expect(issues.length, `${where}\n${spoiled.code}`).toBeGreaterThan(0);
      issues.forEach((i) => seen.add(i.severity));

      const fixed = mockSceneFix({ draft: spoiled, reason: "uwagi kontroli", auto: true });
      expect(inspectScene(fixed.code, input.item), `${where}\n${fixed.code}`).toEqual([]);
      expect(fixed.code, where).toBe(draft.code);
      expect(fixed.rationale).toContain("Po uwagach automatycznej kontroli:");
    });
    // Przełącznik ćwiczy oba rodzaje uwag: błąd formy (parser) i błąd treści (strażnik prawdy).
    expect([...seen].sort()).toEqual(["content", "form"]);
  });

  it("gdy udawane AI nie umie poprawić uwagi, mówi o tym i oddaje tę samą scenę", () => {
    const draft = { code: "rodzaj: punkty\nczas: 10\ntytuł: Pojęcia\n- pierwszy\n- drugi", rationale: "Bo tak." };
    const fixed = mockSceneFix({ draft, reason: "Scenariusz przewiduje scenę rodzaju „Wykres”.", auto: true });
    expect(fixed.code).toBe(draft.code);
    expect(fixed.rationale).toBe("Bo tak. Udawane AI nie umie poprawić uwag automatycznej kontroli do tej sceny.");
  });
});

describe("scena od AI pod kontrolą", () => {
  const storyboard = mockStoryboard({ topic: "funkcja liniowa", count: 4, profile: { ...DEFAULT_PROFILE, subject: "matematyka" } });
  const input: ProposeSceneInput = {
    topic: "funkcja liniowa",
    item: storyboard[2],
    storyboard,
    index: 2,
    profile: { ...DEFAULT_PROFILE, subject: "matematyka" },
    rejected: [{ draft: { code: "stara", rationale: "" }, reason: "za długie" }],
  };

  it("scenariusz ma w tym miejscu wykres", () => {
    expect(input.item.kind).toBe("wykres");
  });

  it("niedbała pierwsza wersja wraca do AI z uwagami strażnika, a nauczyciel dostaje poprawioną", async () => {
    const calls: ProposeSceneInput[] = [];
    const provider = {
      proposeScene: async (i: ProposeSceneInput) => {
        calls.push(i);
        const sent = i.rejected?.at(-1);
        return sent?.auto ? mockSceneFix(sent) : spoilScene(mockScene(i, 0));
      },
    };
    let fixing = 0;
    const result = await proposeCheckedScene(provider, input, { onFixing: () => (fixing += 1) });

    expect(calls).toHaveLength(2);
    expect(fixing).toBe(1);
    // Odrzucenia nauczyciela zostają na liście, uwagi kontroli dochodzą po nich i są oznaczone.
    expect(calls[1].rejected?.map((r) => !!r.auto)).toEqual([false, true]);
    expect(calls[1].rejected?.[1].reason).toContain("nie leży na wykresie");
    expect(result.issues).toEqual([]);
    expect(result.report).toMatchObject({ rounds: 1, shown: "fixed", remaining: 0 });
    expect(result.report.sent).toHaveLength(1);
    expect(result.draft.rationale).toContain("liczę jeszcze raz współrzędne punktów");
  });

  it("dobra pierwsza wersja idzie do nauczyciela bez drugiego zapytania", async () => {
    let calls = 0;
    const provider = { proposeScene: async (i: ProposeSceneInput) => (calls++, mockScene(i, 0)) };
    const result = await proposeCheckedScene(provider, input);
    expect(calls).toBe(1);
    expect(result.report).toEqual({ rounds: 0, sent: [], shown: "first", remaining: 0 });
  });
});
