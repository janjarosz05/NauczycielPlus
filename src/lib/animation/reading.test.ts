import { describe, expect, it } from "vitest";
import { parseScene } from "./code";
import { countWords, READING, readingDuration, readingTempo, sceneWords, tempoText } from "./reading";
import { defaultDuration, LIMITS, type SceneSpec } from "./scene";

const scene = (code: string): SceneSpec => {
  const r = parseScene(code);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.scene;
};

describe("tempo czytania", () => {
  it("liczy wyrazy i liczby, a pomija same znaki", () => {
    expect(countWords("Chlorofil to zielony barwnik")).toBe(4);
    expect(countWords("2x + 3 = 11")).toBe(3);
    expect(countWords("biologia · klasa 7")).toBe(3);
    expect(countWords("  ")).toBe(0);
    expect(countWords(undefined)).toBe(0);
  });

  it("liczy wszystko, co uczeń czyta w scenie: tytuł, treść, opisy punktów i napis", () => {
    expect(sceneWords(scene("rodzaj: punkty\ntytuł: Pojęcia\n- Chlorofil to zielony barwnik\n- Światło\nnapis: Zapisz w zeszycie."))).toBe(9);
    // Tytuł wykresu to wzór „y = 2x + 1” (3 słowa), a punkt to współrzędne (1) i opis (4).
    expect(sceneWords(scene("rodzaj: wykres\nfunkcja: 2x + 1\npunkt: 0; 1 | przecięcie z osią y"))).toBe(8);
    expect(sceneWords(scene("rodzaj: pytanie\npytanie: Ile to 2 + 2?\n- 4\n- 5\nodpowiedź: A"))).toBe(6);
  });

  it("czas domyślny rośnie razem z tekstem, tak żeby wyszło najwyżej 2 słowa na sekundę", () => {
    const short = scene("rodzaj: punkty\n- Parowanie\n- Skraplanie");
    const long = scene(
      "rodzaj: punkty\ntytuł: Najważniejsze pojęcia z dzisiejszej lekcji\n" +
        "- Chlorofil to zielony barwnik, który pochłania światło\n" +
        "- Światło słoneczne dostarcza roślinie energii do pracy\n" +
        "- Z wody i dwutlenku węgla powstaje glukoza i tlen\n" +
        "napis: Te trzy zdania zapisz w zeszycie przed następną lekcją.",
    );
    expect(short.duration).toBe(defaultDuration(short));
    expect(long.duration).toBeGreaterThan(short.duration);
    expect(long.duration).toBe(readingDuration(long));
    expect(readingTempo(long).perSecond).toBeLessThanOrEqual(READING.comfortable);
    expect(readingTempo(long).tooFast).toBe(false);
  });

  it("ostrzega, gdy nauczyciel albo AI wpisze za krótki czas, i mówi, ile wystarczy", () => {
    const fast = scene(
      "rodzaj: punkty\nczas: 5\ntytuł: Fotosynteza\n- Chlorofil to zielony barwnik, który pochłania światło\n- Z wody i dwutlenku węgla powstaje glukoza i tlen",
    );
    const t = readingTempo(fast);
    expect(t.words).toBe(17);
    expect(t.tooFast).toBe(true);
    expect(t.minSeconds).toBe(7);
    expect(tempoText(t.perSecond)).toBe("3,4 słowa na sekundę");
    expect(readingTempo({ ...fast, duration: t.minSeconds }).tooFast).toBe(false);
  });

  it("nie wydłuża sceny ponad limit czasu", () => {
    const items = Array.from({ length: 6 }, (_, i) => `- Zdanie numer ${i + 1} ma tutaj dokładnie dziesięć słów do przeczytania`);
    const s = scene(`rodzaj: punkty\n${items.join("\n")}`);
    expect(s.duration).toBe(LIMITS.maxDuration);
  });
});
