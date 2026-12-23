import type { Locator, Page } from "@playwright/test";
import { TASK_TYPE_LABELS, type TaskType } from "../src/lib/types";
import { chooseOption } from "./lista";

/**
 * Wpisuje klucz tak, jak robi to nauczyciel: w zadaniu zamkniętym zaznacza literę przy odpowiedzi,
 * w „prawda czy fałsz” wybiera jedno z dwóch, a w pozostałych pisze tekst.
 */
export async function fillKey(form: Page | Locator, type: string, key: string) {
  if (type === "zamkniete") await form.getByLabel(`Poprawna: ${key}`).check();
  else if (type === "prawda-falsz") await form.getByLabel(/^p/i.test(key) ? "prawdziwe" : "fałszywe").check();
  else await form.getByLabel("Odpowiedź / klucz").fill(key);
}

/** Nowa klasówka otwarta w kroku „Temat”. */
export async function newExam(page: Page) {
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
}

/** Przejście do kroku: „Temat”, „Zadania” albo „Wydruk”. */
export async function goStep(page: Page, name: "Temat" | "Zadania" | "Wydruk") {
  await page.getByRole("navigation", { name: "Etapy" }).getByRole("button", { name }).click();
}

/** Pierwsze własne zadanie zaczyna się w kroku „Temat”, a następne pod listą zadań. */
export async function openOwnTaskForm(page: Page) {
  await page.getByRole("button", { name: /^(\+ Dodaj własne zadanie|Bez AI: piszę zadania po swojemu)$/ }).click();
}

export interface OwnTask {
  type: TaskType;
  content: string;
  key?: string;
  points?: string;
  options?: string[];
}

export async function addOwnTask(page: Page, { type, content, key, points, options = [] }: OwnTask) {
  await openOwnTaskForm(page);
  await chooseOption(page, "Typ zadania", TASK_TYPE_LABELS[type]);
  await page.getByLabel("Treść zadania").fill(content);
  for (const [i, text] of options.entries()) await page.getByLabel(`Odpowiedź ${"ABCD"[i]}`).fill(text);
  if (key !== undefined) await fillKey(page, type, key);
  if (points !== undefined) await page.getByLabel("Punkty").fill(points);
  await page.getByRole("button", { name: "Dodaj do klasówki" }).click();
}

/** Rozwija zadanie z listy „Na kartce” (jedno naraz) i zwraca jego wiersz. */
export async function openTask(page: Page, index = 0) {
  const item = page.getByTestId("exam-item").nth(index);
  const head = item.locator(".item-head");
  if ((await head.getAttribute("aria-expanded")) !== "true") await head.click();
  return item;
}
