import { describe, expect, it } from "vitest";
import { mockScene, mockStoryboard } from "../ai/mockVideo";
import { DEFAULT_PROFILE } from "../profile";
import { parseScene } from "./code";
import type { SceneSpec } from "./scene";
import { checkScene, countChecks } from "./truth";

/** Scena z kodu (test pada, gdy kod jest błędny, żeby nie sprawdzać pustki). */
function scene(code: string): SceneSpec {
  const r = parseScene(code);
  if (!r.ok) throw new Error(`Błędny kod w teście: ${JSON.stringify(r.errors)}`);
  return r.scene;
}

const statuses = (s: SceneSpec) => checkScene(s).map((c) => `${c.status} ${c.ref}`);

describe("strażnik prawdy: wykres", () => {
  it("punkty na prostej przechodzą, punkt obok prostej to problem z wyliczoną wartością", () => {
    const good = scene("rodzaj: wykres\nfunkcja: 2x + 1\nx: -5..5\npunkt: 0; 1 | przecięcie z osią y\npunkt: -0,5; 0 | miejsce zerowe");
    expect(statuses(good)).toEqual(["ok point:0", "ok point:1"]);

    const bad = scene("rodzaj: wykres\nfunkcja: 2x + 1\nx: -5..5\npunkt: 1; 5");
    const [c] = checkScene(bad);
    expect(c.status).toBe("problem");
    expect(c.message).toBe("Punkt (1; 5) nie leży na wykresie y = 2x + 1: dla x = 1 wychodzi y = 3.");
  });

  it("przy sinusie mówi o punktach językiem π, a przy stopniach w stopniach", () => {
    const rad = scene("rodzaj: wykres\nfunkcja: sin(x)\nx: 0..2π\npunkt: π/2; 1 | maksimum\npunkt: π; 1");
    expect(checkScene(rad).map((c) => c.message)).toEqual([
      "Punkt (π/2; 1) leży na wykresie.",
      "Punkt (π; 1) nie leży na wykresie y = sin(x): dla x = π wychodzi y = 0.",
    ]);
    const deg = scene("rodzaj: wykres\nfunkcja: sin(x°)\nx: 0..360\npunkt: 30; 0,5\npunkt: 180; 0 | miejsce zerowe");
    expect(statuses(deg)).toEqual(["ok point:0", "ok point:1"]);
    expect(checkScene(deg)[0].message).toBe("Punkt (30°; 0,5) leży na wykresie.");
  });

  it("opis punktu musi pasować do wykresu: miejsce zerowe, oś y, maksimum, wierzchołek", () => {
    const s = scene(
      "rodzaj: wykres\nfunkcja: x^2 - 4\nx: -4..4\npunkt: 1; -3 | miejsce zerowe\npunkt: 2; 0 | przecięcie z osią y\npunkt: 0; -4 | maksimum\npunkt: 0; -4 | wierzchołek",
    );
    expect(statuses(s)).toEqual([
      "ok point:0",
      "problem point:0",
      "ok point:1",
      "problem point:1",
      "ok point:2",
      "problem point:2",
      "ok point:3",
    ]);
  });
});

describe("strażnik prawdy: wszystkie rodzaje scen", () => {
  it("kroki, oś czasu i quiz korzystają ze swoich strażników", () => {
    const kroki = scene("rodzaj: kroki\n- 2x + 3 = 11\n- 2x = 14\n- x = 7");
    expect(countChecks(checkScene(kroki)).problem).toBeGreaterThan(0);

    const os = scene("rodzaj: oś czasu\n- 1569 | unia lubelska\n- 1410 | Grunwald");
    expect(statuses(os)).toContain("problem date:1");
    expect(statuses(os).at(-1)).toBe("unverified scene");

    const quiz = scene("rodzaj: pytanie\npytanie: Ile to 2 + 2?\n- 3\n- 4\nodpowiedź: A");
    expect(statuses(quiz)).toEqual(["problem answer"]);
  });

  it("w zwykłym tekście strażnik nie udaje, że coś sprawdził", () => {
    expect(statuses(scene("rodzaj: punkty\n- Fotosynteza zachodzi w nocy.\n- Liście są niebieskie."))).toEqual([
      "unverified scene",
    ]);
    expect(checkScene(scene("rodzaj: plansza\ntytuł: Fotosynteza"))).toEqual([]);
  });

  it("wynik jest zapamiętany dla tej samej sceny", () => {
    const s = scene("rodzaj: kroki\n- 2x = 8\n- x = 4");
    expect(checkScene(s)).toBe(checkScene(s));
  });
});

describe("strażnik prawdy a udawane AI", () => {
  it("udawane AI nie podsuwa scen, w których strażnik znajduje błąd", () => {
    const topics: [string, string][] = [
      ["matematyka", "funkcja liniowa"],
      ["matematyka", "funkcja kwadratowa"],
      ["matematyka", "funkcja wykładnicza"],
      ["matematyka", "sinus i cosinus"],
      ["matematyka", "równania"],
      ["historia", "pierwsi Piastowie"],
      ["biologia", "fotosynteza"],
    ];
    const found: string[] = [];
    for (const [subject, topic] of topics) {
      const profile = { ...DEFAULT_PROFILE, subject };
      const storyboard = mockStoryboard({ topic, count: 10, profile });
      storyboard.forEach((item, index) => {
        for (const variant of [0, 1, 2, 3]) {
          const draft = mockScene({ topic, item, storyboard, index, profile, rejected: [] }, variant);
          const parsed = parseScene(draft.code);
          if (!parsed.ok) continue;
          for (const c of checkScene(parsed.scene)) {
            if (c.status === "problem") found.push(`${topic} / ${item.kind} / ${variant}: ${c.message}`);
          }
        }
      });
    }
    expect(found, found.join("\n")).toEqual([]);
  });
});
