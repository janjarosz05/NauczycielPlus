import { expect, it } from "vitest";
import { titleFromTopic } from "./title";

it("tytuł z tematu tylko wtedy, gdy nauczyciel nie nadał własnego", () => {
  expect(titleFromTopic("Nowa prezentacja", "unia lubelska")).toBe("Unia lubelska");
  expect(titleFromTopic("", " łaźnie rzymskie ")).toBe("Łaźnie rzymskie");
  expect(titleFromTopic("Sprawdzian 2 LO", "unia lubelska")).toBe("Sprawdzian 2 LO");
  expect(titleFromTopic("Nowy filmik", " ")).toBe("Nowy filmik");
});
