import type { Locator, Page } from "@playwright/test";

/**
 * Wpisuje klucz tak, jak robi to nauczyciel: w zadaniu zamkniętym zaznacza literę przy odpowiedzi,
 * w „prawda czy fałsz” wybiera jedno z dwóch, a w pozostałych pisze tekst.
 */
export async function fillKey(form: Page | Locator, type: string, key: string) {
  if (type === "zamkniete") await form.getByLabel(`Poprawna: ${key}`).check();
  else if (type === "prawda-falsz") await form.getByLabel(/^p/i.test(key) ? "prawdziwe" : "fałszywe").check();
  else await form.getByLabel("Odpowiedź / klucz").fill(key);
}
