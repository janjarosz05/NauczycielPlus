import { expect, it } from "vitest";
import { plural } from "./pl";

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
