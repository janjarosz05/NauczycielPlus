import { describe, expect, it } from "vitest";
import { parseScene } from "./code";
import { readField, writeField } from "./fields";

const SCENE = "rodzaj: punkty\nczas: 8\ntytuł: Unia lubelska\n- tytuł: to jest punkt, nie tytuł\nnapis: Rok 1569.";

describe("pola nad tekstem sceny", () => {
  it("czyta tytuł i czas", () => {
    expect(readField(SCENE, "tytul")).toBe("Unia lubelska");
    expect(readField(SCENE, "czas")).toBe("8");
    expect(readField("Tytul:Bez spacji", "tytul")).toBe("Bez spacji");
  });

  it("podmienia tylko jedną wartość, reszta zostaje znak w znak", () => {
    expect(writeField(SCENE, "czas", "12")).toBe(SCENE.replace("czas: 8", "czas: 12"));
    expect(writeField(SCENE, "tytul", "Sejm")).toBe(SCENE.replace("tytuł: Unia lubelska", "tytuł: Sejm"));
  });

  it("zachowuje cudzysłowy, przecinki, dwukropek i kreskę w tytule", () => {
    const title = "Unia „realna”: Korona, Litwa | \"1569\" - po co?";
    const next = writeField(SCENE, "tytul", title);
    expect(readField(next, "tytul")).toBe(title);
    const parsed = parseScene(next);
    expect(parsed.ok && parsed.scene.kind === "punkty" && parsed.scene.title).toBe(title);
  });

  it("nie zjada spacji w trakcie pisania i nie wpuszcza nowych linii", () => {
    expect(readField(writeField(SCENE, "tytul", "Unia "), "tytul")).toBe("Unia ");
    expect(writeField(SCENE, "tytul", "a\nczas: 1")).toContain("tytuł: a czas: 1\n");
    expect(readField(writeField(writeField(SCENE, "tytul", ""), "tytul", "Nowy"), "tytul")).toBe("Nowy");
    expect(writeField("tytuł:", "tytul", "A")).toBe("tytuł: A");
  });

  it("bez takiej linii nie ma pola i tekst się nie zmienia", () => {
    const code = "rodzaj: pytanie\npytanie: Kiedy?\n# tytuł: notatka\n- tytuł: odpowiedź";
    expect(readField(code, "tytul")).toBeNull();
    expect(writeField(code, "tytul", "X")).toBe(code);
  });

  it("działa w tekście z błędem i zachowuje końce linii z Windows", () => {
    const code = "rodzaj: punkty\r\ndziwna linia\r\nczas: dużo\r\ntytuł: A";
    expect(parseScene(code).ok).toBe(false);
    expect(writeField(code, "czas", "8")).toBe("rodzaj: punkty\r\ndziwna linia\r\nczas: 8\r\ntytuł: A");
  });
});
