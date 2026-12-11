// Dane przykładowe do testów jednostkowych.
import type { SceneDraft, Video } from "../types";
import { setStoryboardFromAi } from "./ops";

export const sceneDraft = (code: string): SceneDraft => ({ code, rationale: "" });

export const CODE = {
  plansza: "rodzaj: plansza\nczas: 4\ntytuł: Fotosynteza",
  punkty: "rodzaj: punkty\nczas: 6\ntytuł: Pojęcia\n- Chlorofil\n- Światło",
  pytanie: "rodzaj: pytanie\nczas: 10\npytanie: Co powstaje?\n- Glukoza\n- Azot\nodpowiedź: A",
};

/** Filmik ze scenariuszem od AI (3 sceny: i1 plansza, i2 punkty, i3 pytanie), jeszcze bez kodu scen. */
export function sampleVideo(): Video {
  const empty: Video = {
    id: "v1",
    title: "Fotosynteza",
    subject: "biologia",
    level: "7 klasa",
    topic: "fotosynteza",
    context: "",
    stage: "storyboard",
    storyboard: [],
    scenes: [],
    createdAt: 1,
    updatedAt: 1,
  };
  return setStoryboardFromAi(
    empty,
    [
      { kind: "plansza", title: "Fotosynteza", goal: "cel 1" },
      { kind: "punkty", title: "Pojęcia", goal: "cel 2" },
      { kind: "pytanie", title: "Sprawdź się", goal: "cel 3" },
    ],
    ["i1", "i2", "i3"],
  );
}
