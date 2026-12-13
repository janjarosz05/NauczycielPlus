import { describe, expect, it } from "vitest";
import { parseScene, printScene, type CodeError } from "./code";
import type { SceneSpec } from "./scene";

const ok = (code: string) => {
  const r = parseScene(code);
  if (!r.ok) throw new Error(r.errors.map((e) => `${e.line}: ${e.message}`).join("\n"));
  return r.scene;
};
const errors = (code: string): CodeError[] => {
  const r = parseScene(code);
  return r.ok ? [] : r.errors;
};

const SAMPLES: SceneSpec[] = [
  { kind: "plansza", duration: 4, title: "Funkcja liniowa", subtitle: "matematyka · klasa 8" },
  { kind: "punkty", duration: 7.5, title: "Najważniejsze pojęcia", items: ["Argument", "Wartość funkcji"], caption: "Zapisz je w zeszycie." },
  {
    kind: "kroki",
    duration: 10,
    title: "Rozwiązujemy",
    steps: [{ text: "2x + 3 = 11", note: "odejmuję 3" }, { text: "2x = 8" }, { text: "x = 4", note: "dzielę przez 2" }],
  },
  {
    kind: "wykres",
    duration: 9,
    fn: "2x + 1",
    x: [-5, 5],
    y: [-4.5, 10],
    points: [{ x: -0.5, y: 0, label: "miejsce zerowe" }, { x: 0, y: 1 }],
  },
  { kind: "schemat", duration: 8, items: ["Światło", "Chlorofil", "Glukoza"] },
  { kind: "os-czasu", duration: 9, title: "Piastowie", events: [{ date: "966", label: "Chrzest Polski" }, { date: "1025", label: "Koronacja Chrobrego" }] },
  { kind: "pytanie", duration: 10, question: "Ile to 2 + 2?", options: ["3", "4", "5"], answer: 1 },
];

describe("język scen", () => {
  it("wykres funkcji trygonometrycznej: domyślny zakres, stopnie i zapis z π", () => {
    expect(ok("rodzaj: wykres\nfunkcja: sin(x)")).toMatchObject({ x: [-2 * Math.PI, 2 * Math.PI] });
    expect(ok("rodzaj: wykres\nfunkcja: sin(x°)")).toMatchObject({ x: [0, 360] });
    expect(ok("rodzaj: wykres\nfunkcja: 2x + 1")).toMatchObject({ x: [-5, 5] });

    // Przy x° oś jest w stopniach: „0°..360°” i „90°” to po prostu liczby stopni. Opis zostaje bez zmian.
    expect(ok("rodzaj: wykres\nfunkcja: sin(x°)\nx: 0°..360°\npunkt: 90°; 1 | maksimum przy 90°")).toMatchObject({
      x: [0, 360],
      points: [{ x: 90, y: 1, label: "maksimum przy 90°" }],
    });
    // Przy sin(x) oś jest w radianach, więc stopnie w zakresie się przeliczają.
    expect(ok("rodzaj: wykres\nfunkcja: sin(x)\nx: 0°..360°\npunkt: 90°; 1")).toMatchObject({
      x: [0, 2 * Math.PI],
      points: [{ x: Math.PI / 2, y: 1 }],
    });

    const s: SceneSpec = {
      kind: "wykres",
      duration: 8,
      fn: "sin(x)",
      x: [-2 * Math.PI, 2 * Math.PI],
      y: [-1.5, 1.5],
      points: [{ x: Math.PI / 2, y: 1, label: "maksimum" }, { x: (3 * Math.PI) / 2, y: -1 }],
    };
    const code = printScene(s);
    expect(code).toContain("x: -2π..2π");
    expect(code).toContain("punkt: π/2; 1 | maksimum");
    expect(code).toContain("punkt: 3π/2; -1");
    expect(ok(code)).toEqual(s);
  });

  it("kod zapisany przez printScene czyta się z powrotem jako ta sama scena", () => {
    for (const s of SAMPLES) expect(ok(printScene(s))).toEqual(s);
  });

  it("wybacza drobiazgi: brak polskich znaków, numerowane kroki, sekundy, komentarze", () => {
    const s = ok(
      [
        "# scena z rozwiązaniem",
        "Rodzaj: Kroki",
        "czas: 8 s",
        "tytul: Równanie",
        "1. 2x = 8 | dzielę przez 2",
        "2) x = 4",
      ].join("\n"),
    );
    expect(s).toMatchObject({ kind: "kroki", duration: 8, title: "Równanie" });
    expect(s.kind === "kroki" && s.steps).toEqual([{ text: "2x = 8", note: "dzielę przez 2" }, { text: "x = 4" }]);
    expect(ok("rodzaj: os czasu\n- 1410 | Grunwald\n- 1569 | Unia lubelska").kind).toBe("os-czasu");
    expect(ok("rodzaj: wykres\nfunkcja: sin(x)\nx: <-2pi; 2pi>")).toMatchObject({ x: [-2 * Math.PI, 2 * Math.PI] });
  });

  it("bez polecenia „czas” dobiera czas do ilości treści", () => {
    expect(ok("rodzaj: punkty\n- a").duration).toBe(5);
    expect(ok("rodzaj: punkty\n- a\n- b\n- c\n- d\n- e").duration).toBe(11);
  });

  it("zgłasza błędy po polsku, z numerem linii", () => {
    expect(errors("tytuł: Bez rodzaju")).toEqual([{ line: 0, message: "Brakuje linii „rodzaj: …”, np. rodzaj: punkty." }]);
    expect(errors("rodzaj: film")[0].message).toMatch(/Nie znam rodzaju sceny „film”/);
    expect(errors("rodzaj: punkty\nkolor: czerwony\n- a")[0]).toMatchObject({ line: 2, message: expect.stringMatching(/Nie znam polecenia „kolor”/) });
    expect(errors("rodzaj: punkty\nfunkcja: x\n- a")[0]).toMatchObject({ line: 2, message: expect.stringMatching(/nie pasuje do sceny „punkty”/) });
    expect(errors("rodzaj: wykres\nfunkcja: x\n- a")[0].message).toMatch(/nie ma listy/);
    expect(errors("rodzaj: wykres\nfunkcja: 2x +")[0]).toMatchObject({ line: 2, message: expect.stringMatching(/urywa się/) });
    expect(errors("rodzaj: wykres\nfunkcja: x\nx: 5..-5")[0].message).toMatch(/mniejszy niż koniec/);
    expect(errors("rodzaj: wykres\nfunkcja: x\npunkt: 7; 1")[0].message).toMatch(/poza zakresem osi x/);
    expect(errors("rodzaj: wykres\nfunkcja: sqrt(x)\nx: -5..-1")[0].message).toMatch(/nie ma wartości/);
    expect(errors("rodzaj: pytanie\npytanie: ?\n- a\n- b\nodpowiedź: C")[0].message).toMatch(/Wpisz jedną z liter: A, B/);
    expect(errors("rodzaj: schemat\n- tylko jeden")[0].message).toMatch(/co najmniej 2/);
    expect(errors("rodzaj: punkty\nczas: 90\n- a")[0].message).toMatch(/od 2 do 30 sekund/);
    expect(errors("rodzaj: punkty\n-bez spacji")[0].message).toMatch(/dodaj spację/);
    expect(errors(`rodzaj: punkty\n${"- a\n".repeat(7)}`)[0].message).toMatch(/najwyżej 6/);
    expect(errors("rodzaj: os czasu\n- 966 Chrzest\n- 1025 | Koronacja")[0].message).toMatch(/datę i wydarzenie/);
  });
});

describe("język scen: scena musi się udać, zanim trafi do nauczyciela", () => {
  const words = (n: number) => "słowo ".repeat(Math.ceil(n / 6)).slice(0, n).trim().padEnd(n, "a");

  it("długie odpowiedzi w quizie mieszczą się w całości, a za długie parser odrzuca", () => {
    const quiz = (len: number) =>
      `rodzaj: pytanie\npytanie: ${words(160)}\n${["A", "B", "C", "D"].map(() => `- ${words(len)}`).join("\n")}\nodpowiedź: B\nnapis: ${words(150)}`;
    expect(ok(quiz(80)).kind).toBe("pytanie");
    expect(errors(quiz(85))[0].message).toBe("Za długi tekst (85 znaków, najwyżej 80).");
  });

  it("za krótki czas: parser podaje minimum i mówi dlaczego", () => {
    expect(errors("rodzaj: pytanie\nczas: 4\npytanie: Ile to 2 + 2?\n- 3\n- 4\nodpowiedź: B")).toEqual([
      {
        line: 2,
        message:
          "Za krótki czas: ta scena potrzebuje co najmniej 6 s, żeby uczniowie zdążyli pomyśleć i zobaczyć poprawną odpowiedź.",
      },
    ]);
    // Bez polecenia „czas” scena dostaje co najmniej tyle, ile potrzebuje.
    expect(ok("rodzaj: wykres\nfunkcja: x\npunkt: 0; 0\npunkt: 1; 1\npunkt: 2; 2\npunkt: 3; 3\npunkt: 4; 4\npunkt: 5; 5").duration).toBeGreaterThanOrEqual(6.5);
  });

  it("za dużo tekstu w scenie: parser wskazuje element i prosi o skrócenie", () => {
    const heavy =
      `rodzaj: kroki\ntytuł: ${words(80)}\n` +
      Array.from({ length: 6 }, () => `- ${words(40)} | ${words(60)}`).join("\n") +
      `\nnapis: ${words(150)}`;
    const [e] = errors(heavy);
    expect(e.message).toMatch(/tekst wychodzi poza kadr, bo w scenie jest za dużo tekstu/);
    expect(e.line).toBeGreaterThan(2);
  });
});
