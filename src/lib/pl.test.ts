import { expect, it } from "vitest";
import { ago, plural } from "./pl";

it("odmienia po polsku", () => {
  const z = (n: number) => `${n} ${plural(n, "zadanie", "zadania", "zadań")}`;
  expect([0, 1, 2, 4, 5, 12, 14, 21, 22, 25, 112].map(z)).toEqual([
    "0 zadań",
    "1 zadanie",
    "2 zadania",
    "4 zadania",
    "5 zadań",
    "12 zadań",
    "14 zadań",
    "21 zadań",
    "22 zadania",
    "25 zadań",
    "112 zadań",
  ]);
  expect(plural(3, "czeka", "czekają", "czeka")).toBe("czekają");
});

it("mówi po ludzku, kiedy coś się zmieniło", () => {
  const now = new Date(2026, 11, 14, 12, 0).getTime();
  const min = 60_000;
  expect(ago(now - 20_000, now)).toBe("przed chwilą");
  expect(ago(now - 1 * min, now)).toBe("1 minutę temu");
  expect(ago(now - 3 * min, now)).toBe("3 minuty temu");
  expect(ago(now - 25 * min, now)).toBe("25 minut temu");
  expect(ago(now - 60 * min, now)).toBe("godzinę temu");
  expect(ago(now - 5 * 60 * min, now)).toBe("5 godzin temu");
  expect(ago(new Date(2026, 11, 13, 9, 0).getTime(), now)).toBe("wczoraj");
  expect(ago(new Date(2026, 11, 10, 9, 0).getTime(), now)).toBe("4 dni temu");
  expect(ago(new Date(2026, 11, 2, 9, 0).getTime(), now)).toBe("2 grudnia");
  expect(ago(new Date(2025, 10, 5, 9, 0).getTime(), now)).toBe("5 listopada 2025");
  // Zegar komputera cofnięty: nie „za 5 minut”, tylko „przed chwilą”.
  expect(ago(now + 5 * min, now)).toBe("przed chwilą");
});
