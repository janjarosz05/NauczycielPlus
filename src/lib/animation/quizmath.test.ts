import { describe, expect, it } from "vitest";
import { checkQuiz, expectedFromQuestion, locateMath } from "./quizmath";

const run = (question: string, options: string[], answer: number) => checkQuiz({ question, options, answer });

describe("strażnik pytania: odpowiedzi w quizie", () => {
  it("potwierdza zaznaczoną poprawną odpowiedź rachunku", () => {
    const checks = run("Ile to 3 · 4 + 2?", ["12", "14", "20", "9"], 1);
    expect(checks).toHaveLength(1);
    expect(checks[0].status).toBe("ok");
    expect(checks[0].message).toBe("Rachunek się zgadza: 3 · 4 + 2 = 14, to odpowiedź B.");
  });

  it("wskazuje poprawną odpowiedź, gdy zaznaczono złą", () => {
    const checks = run("Ile to 3 · 4 + 2?", ["12", "14", "20", "9"], 0);
    expect(checks).toEqual([
      {
        status: "problem",
        ref: "answer",
        message: "Zaznaczona odpowiedź A (12) jest błędna: 3 · 4 + 2 = 14, czyli poprawna jest odpowiedź B.",
      },
    ]);
  });

  it("mówi, że żadna odpowiedź nie jest poprawna", () => {
    const checks = run("Ile to 3 · 4 + 2?", ["12", "15", "20", "9"], 0);
    expect(checks).toEqual([{ status: "problem", ref: "answer", message: "Żadna odpowiedź nie jest poprawna: 3 · 4 + 2 = 14." }]);
  });

  it("wykrywa błędny wynik prostego działania", () => {
    const checks = run("Ile to 2 + 2?", ["3", "4"], 0);
    expect(checks.some((c) => c.status === "problem" && c.ref === "answer")).toBe(true);
  });

  it("mówi, gdy poprawnych odpowiedzi jest więcej niż jedna", () => {
    const checks = run("Ile to 2 + 2?", ["4", "5", "2 · 2", "3"], 1);
    // Dwie poprawne odpowiedzi są też takie same co do wartości, więc strażnik zgłasza oba problemy.
    expect(checks).toContainEqual({
      status: "problem",
      ref: "answer",
      message: "Poprawne są aż dwie odpowiedzi: A i C (obie to 4).",
    });
    expect(checks).toContainEqual({
      status: "problem",
      ref: "option:2",
      message: "Odpowiedzi A i C są takie same („4”).",
    });
  });

  it("wykrywa takie same odpowiedzi, także liczby zapisane inaczej", () => {
    const checks = run("Ile to 1 + 1?", ["0,5", "1/2", "2", "3"], 2);
    expect(checks).toContainEqual({
      status: "problem",
      ref: "option:1",
      message: "Odpowiedzi A i B są takie same („0,5”).",
    });
    expect(checks).toContainEqual({ status: "ok", ref: "answer", message: "Rachunek się zgadza: 1 + 1 = 2, to odpowiedź C." });
  });

  it("wykrywa takie same odpowiedzi tekstowe bez względu na wielkość liter i kropkę", () => {
    const checks = run("Kto napisał „Pana Tadeusza”?", ["Mickiewicz", " mickiewicz."], 0);
    expect(checks).toContainEqual({
      status: "problem",
      ref: "option:1",
      message: "Odpowiedzi A i B są takie same („Mickiewicz”).",
    });
  });

  it("czyta odpowiedzi „x = …” przy równaniu", () => {
    const checks = run("Rozwiąż równanie 2x + 3 = 11.", ["x = 4", "x = 7"], 0);
    expect(checks).toEqual([{ status: "ok", ref: "answer", message: "Rozwiązanie się zgadza: x = 4, to odpowiedź A." }]);
  });

  it("rozwiązuje równania z x po obu stronach i z poleceniem w zdaniu", () => {
    expect(run("Dla jakiego x zachodzi 3x − 1 = 8?", ["2", "x = 3"], 1)).toEqual([
      { status: "ok", ref: "answer", message: "Rozwiązanie się zgadza: x = 3, to odpowiedź B." },
    ]);
    expect(run("Ile wynosi x, jeśli 5x = 20?", ["x = 4", "x = 5"], 0)).toEqual([
      { status: "ok", ref: "answer", message: "Rozwiązanie się zgadza: x = 4, to odpowiedź A." },
    ]);
  });

  it("liczy wyniki z dzieleniem, potęgą, minusem i ułamkami dziesiętnymi", () => {
    expect(run("Ile to 12 : 4?", ["2", "3"], 1)[0]).toMatchObject({
      status: "ok",
      message: "Rachunek się zgadza: 12 : 4 = 3, to odpowiedź B.",
    });
    expect(run("Ile wynosi 2³ − 5?", ["3", "4"], 0)[0]).toMatchObject({
      status: "ok",
      message: "Rachunek się zgadza: 2³ − 5 = 3, to odpowiedź A.",
    });
    expect(run("Ile to −3 + 5?", ["2", "8"], 0)[0]).toMatchObject({
      status: "ok",
      message: "Rachunek się zgadza: −3 + 5 = 2, to odpowiedź A.",
    });
    expect(run("Ile to 0,5 + 0,25?", ["0,75", "1"], 0)[0]).toMatchObject({
      status: "ok",
      message: "Rachunek się zgadza: 0,5 + 0,25 = 0,75, to odpowiedź A.",
    });
    expect(run("Oblicz: 12 : 4 + 1", ["4", "5"], 0)[0]).toMatchObject({
      status: "ok",
      message: "Rachunek się zgadza: 12 : 4 + 1 = 4, to odpowiedź A.",
    });
  });

  it("liczy procent z liczby", () => {
    expect(run("Ile to 20% z 50?", ["10", "5"], 0)[0]).toMatchObject({
      status: "ok",
      message: "Rachunek się zgadza: 20% z 50 = 10, to odpowiedź A.",
    });
  });

  it("mówi, gdy odpowiedzi nie są liczbami", () => {
    expect(run("Ile to 3 · 4 + 2?", ["dwanaście", "czternaście"], 0)).toEqual([
      {
        status: "unverified",
        ref: "answer",
        message: "Pytanie to rachunek (wynik: 14), ale odpowiedzi nie są liczbami, więc aplikacja ich nie porównała.",
      },
    ]);
  });

  it("zgłasza zaznaczenie, którego nie ma", () => {
    const checks = run("Ile to 2 + 2?", ["3", "4"], 5);
    expect(checks).toEqual([
      { status: "problem", ref: "answer", message: "Zaznaczona odpowiedź nie istnieje: pytanie ma 2 odpowiedzi." },
    ]);
  });
});

describe("strażnik pytania: pytania bez rachunku", () => {
  it("nie wymyśla sprawdzenia dla pytania o fakty", () => {
    const checks = run("Kto napisał „Pana Tadeusza”?", ["Mickiewicz", "Słowacki"], 0);
    expect(checks).toEqual([
      {
        status: "unverified",
        ref: "answer",
        message: "Aplikacja nie sprawdzi, czy odpowiedź A jest poprawna (to nie jest rachunek). Sprawdź to samodzielnie.",
      },
    ]);
  });

  it("nie zgłasza problemu przy dacie w pytaniu bez rachunku", () => {
    const checks = run("W którym roku była bitwa pod Grunwaldem?", ["1410", "1525", "966"], 0);
    expect(checks).toHaveLength(1);
    expect(checks[0].status).toBe("unverified");
    expect(checks.some((c) => c.status === "problem")).toBe(false);
  });
});

describe("strażnik quizu: zapisy, które tylko wyglądają na działanie", () => {
  it("zakres lat z łącznikiem i godzina nie są rachunkiem", () => {
    const years = checkQuiz({ question: "Ile lat trwała wojna 1914-1918?", options: ["4", "5"], answer: 0 });
    expect(years.map((c) => c.status)).toEqual(["unverified"]);
    const time = checkQuiz({ question: "Co zaczęło się o 12:30?", options: ["obiad", "lekcja"], answer: 0 });
    expect(time.map((c) => c.status)).toEqual(["unverified"]);
  });
});

describe("miejsce rachunku w treści", () => {
  const spot = (q: string) => {
    const s = locateMath(q);
    return s ? [s.kind, q.slice(s.start, s.end), s.expected.result] : null;
  };

  it("wskazuje dokładnie fragment z działaniem", () => {
    expect(spot("Ile wynosi x w równaniu 2x + 3 = 11?")).toEqual(["equation", "2x + 3 = 11", "x = 4"]);
    expect(spot("Oblicz: 12 : 4 + 2.")).toEqual(["arithmetic", "12 : 4 + 2", "5"]);
    expect(spot("Ile to 20% z 150 zł?")).toEqual(["percent", "20% z 150", "30"]);
    expect(spot("Wymień trzy organelle komórki.")).toBeNull();
  });

  it("dwukropek przed równaniem nie zasłania równania", () => {
    expect(spot("Rozwiąż równanie: 3x − 5 = 10.")).toEqual(["equation", "3x − 5 = 10", "x = 5"]);
    expect(expectedFromQuestion("Rozwiąż równanie: 3x − 5 = 10.")?.value).toBe(5);
  });
});
