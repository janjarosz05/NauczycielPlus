import { describe, expect, it } from "vitest";
import type { TaskDraft } from "../types";
import { answerIndex } from "./draft";
import { checkTask, keyNumber } from "./guard";

const closed = (content: string, options: string[], answer: string): TaskDraft => ({
  type: "zamkniete",
  content,
  options,
  answer,
  points: 1,
  rationale: "",
});
const computed = (content: string, answer: string): TaskDraft => ({
  type: "obliczeniowe",
  content,
  answer,
  points: 2,
  rationale: "",
});
const summary = (d: TaskDraft) => checkTask(d).map((c) => `${c.status}: ${c.message}`);

describe("odczyt klucza", () => {
  it("rozpoznaje literę odpowiedzi w różnych zapisach", () => {
    expect(["A", "b", "C)", "Odp. D", "Odpowiedź: B", "A. fotosynteza", "(c)"].map(answerIndex)).toEqual([
      0, 1, 2, 3, 1, 0, 2,
    ]);
    expect(answerIndex("Fałsz")).toBeNull();
    expect(answerIndex("")).toBeNull();
  });

  it("bierze liczbę po ostatnim „=” albo jedyną liczbę i nie zgaduje przy kilku", () => {
    expect(keyNumber("a + b = 14")).toEqual({ value: 14, decimals: 0 });
    expect(keyNumber("x = −3/4")).toEqual({ value: -0.75, decimals: 0 });
    expect(keyNumber("24 cm²")).toEqual({ value: 24, decimals: 0 });
    expect(keyNumber("≈ 0,33")).toEqual({ value: 0.33, decimals: 2 });
    expect(keyNumber("12 cm² (3 · 4)")).toBeNull();
    expect(keyNumber("zależy od danych")).toBeNull();
  });
});

describe("zadanie zamknięte", () => {
  it("chwali dobry klucz i łapie zły", () => {
    const q = "Ile to 3 · 4 + 2?";
    expect(summary(closed(q, ["12", "14", "20", "18"], "B"))).toEqual([
      "ok: Rachunek się zgadza: 3 · 4 + 2 = 14, to odpowiedź B.",
    ]);
    expect(summary(closed(q, ["12", "14", "20", "18"], "A"))).toEqual([
      "problem: Zaznaczona odpowiedź A (12) jest błędna: 3 · 4 + 2 = 14, czyli poprawna jest odpowiedź B.",
    ]);
  });

  it("sprawdza równanie w treści", () => {
    const d = closed("Rozwiąż równanie 2x + 3 = 11.", ["x = 3", "x = 4", "x = 7", "x = 5,5"], "C");
    expect(summary(d)).toEqual([
      "problem: Zaznaczona odpowiedź C (x = 7) jest błędna: x = 4, czyli poprawna jest odpowiedź B.",
    ]);
  });

  it("łapie klucz, który nie wskazuje żadnej odpowiedzi", () => {
    expect(summary(closed("Ile to 2 + 2?", ["3", "4", "5", "6"], "E"))).toEqual([
      "problem: Klucz „E” nie wskazuje żadnej z odpowiedzi A–D.",
    ]);
    expect(summary(closed("Ile to 2 + 2?", ["3", "4", "5", "6"], ""))).toEqual([
      "problem: Brak klucza: wpisz literę poprawnej odpowiedzi (A–D).",
    ]);
  });

  it("bez rachunku milczy, ale nadal łapie powtórzone odpowiedzi", () => {
    const bio = "Który proces zachodzi w chloroplastach?";
    expect(checkTask(closed(bio, ["Fotosynteza", "Oddychanie", "Fermentacja", "Transpiracja"], "A"))).toEqual([]);
    expect(summary(closed(bio, ["Fotosynteza", "Oddychanie", "fotosynteza", "Transpiracja"], "A"))).toEqual([
      "problem: Odpowiedzi A i C są takie same („Fotosynteza”).",
    ]);
  });

  it("nie zgłasza fałszywych błędów przy zakresie lat", () => {
    expect(checkTask(closed("Ile lat trwała I wojna światowa (1914-1918)?", ["3", "4", "5", "6"], "B"))).toEqual([]);
  });

  it("liczy litery tak jak na kartce, gdzie puste pola znikają", () => {
    // Na kartce: A. 3, B. 5, C. 4. Litera D nie istnieje.
    expect(summary(closed("Ile to 2 + 2?", ["3", "", "5", "4"], "D"))).toEqual([
      "problem: Klucz „D” nie wskazuje żadnej z odpowiedzi A–C.",
    ]);
    expect(summary(closed("Ile to 2 + 2?", ["3", "", "5", "4"], "C"))).toEqual([
      "ok: Rachunek się zgadza: 2 + 2 = 4, to odpowiedź C.",
    ]);
  });
});

describe("zadanie obliczeniowe", () => {
  it("porównuje liczbę z klucza z rachunkiem z treści", () => {
    expect(summary(computed("Oblicz 15% z 80.", "12"))).toEqual(["ok: Klucz się zgadza: 15% z 80 = 12."]);
    expect(summary(computed("Oblicz 3 · 4 + 2.", "Wynik = 15"))).toEqual(["problem: Klucz podaje 15, a 3 · 4 + 2 = 14."]);
    expect(summary(computed("Rozwiąż równanie 5x − 2 = 13.", "x = 4"))).toEqual([
      "problem: Klucz podaje 4, a rozwiązanie równania to x = 3.",
    ]);
  });

  it("przyjmuje zaokrąglony klucz", () => {
    expect(summary(computed("Oblicz 1 : 3 z dokładnością do części setnych.", "≈ 0,33"))).toEqual([
      "ok: Klucz się zgadza: 1 : 3 = 0,3333.",
    ]);
  });

  it("mówi wprost, gdy klucz nie podaje jednej liczby", () => {
    expect(summary(computed("Oblicz 3 · 4.", "12 cm² (3 · 4)"))).toEqual([
      "unverified: W treści jest rachunek (wynik: 12), ale klucz nie podaje jednej liczby, więc aplikacja go nie porównała.",
    ]);
  });

  it("milczy, gdy w treści nie ma czego liczyć", () => {
    expect(checkTask(computed("Oblicz wartość dla danych a = 5, b = 9.", "a + b = 14"))).toEqual([]);
  });
});

describe("liczby jak na lekcji przedsiębiorczości", () => {
  const calc = (content: string, answer: string) => checkTask({ type: "obliczeniowe", content, answer, points: 1, rationale: "" });
  const closed = (content: string, options: string[], answer: string) =>
    checkTask({ type: "zamkniete", content, options, answer, points: 1, rationale: "" });
  const statuses = (checks: { status: string }[]) => checks.map((c) => c.status);

  it("spacja w dużej liczbie nie psuje rachunku", () => {
    expect(statuses(calc("Oblicz 5% z 12 000 zł.", "600 zł"))).toEqual(["ok"]);
    expect(statuses(calc("Oblicz 5% z 12\u00a0000 zł.", "600"))).toEqual(["ok"]);
    expect(statuses(calc("Oblicz: 1 000 000 : 4", "250 000"))).toEqual(["ok"]);
    expect(statuses(calc("Oblicz: 12 000 · 3", "35 000"))).toEqual(["problem"]);
    expect(keyNumber("razem = 1 250 000 zł")?.value).toBe(1_250_000);
    // Rok i liczba obok siebie to nie jedna liczba.
    expect(keyNumber("1569 100")).toBeNull();
  });

  it("odpowiedzi z tą samą jednostką są porównywane", () => {
    expect(statuses(closed("Ile to 5% z 12 000 zł?", ["60 zł", "600 zł", "6 000 zł"], "B"))).toEqual(["ok"]);
    expect(statuses(closed("Ile to 5% z 12 000 zł?", ["60 zł", "600 zł", "6 000 zł"], "A"))).toEqual(["problem"]);
    // Wynik w innej jednostce: aplikacja nie twierdzi, że wszystkie odpowiedzi są złe.
    expect(statuses(closed("Ile to jest 3 · 20 minut?", ["1 godz.", "2 godz.", "3 godz."], "A"))).toEqual(["unverified"]);
  });

  it("nie zgłasza błędu tam, gdzie rachunek to tylko część zadania albo wcale nie rachunek", () => {
    expect(statuses(calc("Cena to 500 zł. Oblicz 10% z 200 zł i odejmij od ceny.", "480 zł"))).toEqual(["unverified"]);
    expect(calc("Ile to 5% z 2 mln zł?", "100 000 zł")).toEqual([]);
    expect(calc("Ustawę poparło 2/3 posłów. Ilu to posłów?", "306")).toEqual([]);
    expect(statuses(closed("W klasie są 33 osoby. Ile to 1/3 + 1/3 klasy?", ["11", "22", "33"], "B"))).toEqual(["unverified"]);
  });
});
