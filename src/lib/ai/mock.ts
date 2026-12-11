import type { TaskDraft, TaskType } from "../types";
import { STYLE_LABELS } from "../types";
import type { AIProvider, ProposeTasksInput } from "./provider";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

let counter = 0;

function makeTask(type: TaskType, input: ProposeTasksInput, n: number): TaskDraft {
  const { topic, profile, rejected } = input;
  const subject = profile.subject || "przedmiot";
  const level = profile.level || "dowolny poziom";
  const lastReason = rejected?.at(-1)?.reason;
  const why =
    `Przykładowa propozycja (udawane AI). Typ dobrany z Twojego profilu, ` +
    `styl: ${STYLE_LABELS[profile.style].toLowerCase()}, poziom: ${level}.` +
    (lastReason ? ` Uwzględniam Twoją uwagę: „${lastReason}”.` : "");

  switch (type) {
    case "zamkniete":
      return {
        type,
        content: `(${subject}) Które zdanie najlepiej opisuje zagadnienie „${topic}”? [wariant ${n}]`,
        options: [
          `Definicja pojęcia „${topic}”`,
          "Częsty błąd uczniów",
          "Pojęcie z innego działu",
          "Zdanie prawdziwe tylko częściowo",
        ],
        answer: "A",
        points: 1,
        rationale: why,
      };
    case "otwarte":
      return {
        type,
        content: `Wyjaśnij własnymi słowami, czym jest „${topic}”, i podaj przykład z życia codziennego. [wariant ${n}]`,
        answer: "Poprawna definicja + trafny, samodzielny przykład.",
        points: 3,
        rationale: why + " Zadanie otwarte sprawdza rozumienie, a nie zapamiętanie.",
      };
    case "prawda-falsz":
      return {
        type,
        content: `Prawda czy fałsz: „${topic}” dotyczy wyłącznie sytuacji szczególnych. [wariant ${n}]`,
        answer: "Fałsz",
        points: 1,
        rationale: why,
      };
    case "uzupelnianie":
      return {
        type,
        content: `Uzupełnij: Najważniejszą cechą zagadnienia „${topic}” jest ________. [wariant ${n}]`,
        answer: "(wpisz oczekiwaną odpowiedź)",
        points: 1,
        rationale: why + " Luka wymaga od Ciebie wpisania klucza, bo udawane AI go nie zna.",
      };
    case "obliczeniowe":
      return {
        type,
        content: `Zadanie obliczeniowe związane z tematem „${topic}”: oblicz wartość dla danych a = ${n + 2}, b = ${n * 3}. [wariant ${n}]`,
        answer: `a + b = ${n + 2 + n * 3}`,
        points: 2,
        rationale: why,
      };
  }
}

/** Udawane AI: zwraca przewidywalne, szablonowe propozycje bez klucza API. */
export const mockProvider: AIProvider = {
  name: "Udawane AI (bez klucza API)",
  async proposeTasks(input) {
    await wait(500);
    const types = input.types.length ? input.types : (["otwarte"] as TaskType[]);
    return Array.from({ length: input.count }, (_, i) => {
      counter += 1;
      return makeTask(types[i % types.length], input, counter);
    });
  },
};
