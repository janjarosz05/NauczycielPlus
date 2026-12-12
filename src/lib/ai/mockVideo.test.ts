import { describe, expect, it } from "vitest";
import { parseScene } from "../animation/code";
import { READING, readingTempo } from "../animation/reading";
import { DEFAULT_PROFILE } from "../profile";
import { mockScene, mockStoryboard } from "./mockVideo";

const TOPICS: [string, string][] = [
  ["matematyka", "funkcja liniowa"],
  ["matematyka", "funkcja kwadratowa"],
  ["historia", "pierwsi Piastowie"],
  ["biologia", "fotosynteza"],
];

describe("udawane AI dla filmików", () => {
  it("scenariusz zaczyna się planszą, kończy podsumowaniem i ma tyle scen, ile prosi nauczyciel", () => {
    for (const count of [2, 6, 10]) {
      const sb = mockStoryboard({ topic: "fotosynteza", count, profile: DEFAULT_PROFILE });
      expect(sb).toHaveLength(count);
      expect(sb[0].kind).toBe("plansza");
      expect(sb.at(-1)?.title).toBe("Podsumowanie");
    }
  });

  it("każda scena od udawanego AI ma poprawny kod, także po odrzuceniu z uwagą", () => {
    for (const [subject, topic] of TOPICS) {
      const profile = { ...DEFAULT_PROFILE, subject };
      const storyboard = mockStoryboard({ topic, count: 10, profile });
      storyboard.forEach((item, index) => {
        for (const variant of [0, 1, 2, 3]) {
          for (const reason of ["", "za długie", "za dużo tekstu"]) {
            const draft = mockScene(
              { topic, item, storyboard, index, profile, rejected: reason ? [{ draft: { code: "", rationale: "" }, reason }] : [] },
              variant,
            );
            const parsed = parseScene(draft.code);
            expect(parsed.ok, `${topic} / ${item.kind} / ${variant} / ${reason}\n${draft.code}\n${JSON.stringify(parsed)}`).toBe(true);
            if (parsed.ok) expect(parsed.scene.kind).toBe(item.kind);
          }
        }
      });
    }
  });

  it("daje uczniom czas na przeczytanie: najwyżej 2 słowa na sekundę, a po prośbie o krótszą scenę najwyżej 2,5", () => {
    for (const [subject, topic] of TOPICS) {
      const profile = { ...DEFAULT_PROFILE, subject };
      const storyboard = mockStoryboard({ topic, count: 10, profile });
      storyboard.forEach((item, index) => {
        for (const variant of [0, 1, 2, 3]) {
          for (const reason of ["", "za długie, krócej"]) {
            const draft = mockScene(
              { topic, item, storyboard, index, profile, rejected: reason ? [{ draft: { code: "", rationale: "" }, reason }] : [] },
              variant,
            );
            const parsed = parseScene(draft.code);
            if (!parsed.ok) throw new Error(draft.code);
            const limit = reason ? READING.max : READING.comfortable;
            expect(readingTempo(parsed.scene).perSecond, `${topic} / ${item.kind} / ${variant} / ${reason}\n${draft.code}`).toBeLessThanOrEqual(limit + 1e-9);
          }
        }
      });
    }
  });

  it("uwzględnia powód odrzucenia", () => {
    const storyboard = mockStoryboard({ topic: "fotosynteza", count: 6, profile: DEFAULT_PROFILE });
    const input = { topic: "fotosynteza", item: storyboard[1], storyboard, index: 1, profile: DEFAULT_PROFILE };
    const before = parseScene(mockScene(input, 0).code);
    const after = mockScene({ ...input, rejected: [{ draft: { code: "", rationale: "" }, reason: "za dużo tekstu, krócej" }] }, 0);
    const parsed = parseScene(after.code);
    expect(after.rationale).toMatch(/Uwzględniam Twoją uwagę: „za dużo tekstu, krócej”/);
    if (before.ok && parsed.ok && before.scene.kind === "punkty" && parsed.scene.kind === "punkty") {
      expect(parsed.scene.items.length).toBe(before.scene.items.length - 1);
      expect(parsed.scene.duration).toBeLessThan(before.scene.duration);
    } else throw new Error("oczekiwano sceny z punktami");
  });
});
