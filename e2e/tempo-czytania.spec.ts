import { expect, test } from "@playwright/test";
import { openFold } from "./fold";

/**
 * Tempo czytania: za krótki czas sceny przy dużej ilości tekstu daje ostrzeżenie na żywo w edytorze
 * i na karcie sceny. Ostrzeżenie niczego nie blokuje: nauczyciel może zostawić swój czas.
 */
test("ostrzeżenie o za szybkim tempie czytania", async ({ page }) => {
  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  await page.getByLabel("Temat filmiku").fill("fotosynteza");
  await page.getByLabel("Ile scen?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o scenariusz" }).click();
  await expect(page.getByTestId("storyboard-item")).toHaveCount(2);
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();

  const card = page.getByTestId("scene-card");
  await expect(card).toContainText("scena 1 z 2");
  await expect(page.getByTestId("scene-player").locator("canvas")).toBeVisible();
  // Scena od AI ma czas dobrany do liczby słów, więc nie ma ostrzeżenia.
  await expect(card).toContainText("tempo czytania:");
  await expect(card.getByTestId("reading-tempo")).toHaveCount(0);

  await card.getByRole("button", { name: "✎ Popraw" }).click();
  await openFold(card, "scene-text-fold");
  const code = card.getByLabel("Tekst sceny", { exact: true });
  const title = "tytuł: Fotosynteza, czyli jak rośliny wytwarzają pokarm\npodtytuł: biologia dla klasy siódmej";
  await code.fill(`rodzaj: plansza\nczas: 3\n${title}`);
  const tempo = card.getByTestId("reading-tempo");
  await expect(tempo).toContainText("Za szybko do czytania: 10 słów w 3 s");
  await expect(tempo).toContainText("co najmniej 4 s");

  await code.fill(`rodzaj: plansza\nczas: 4\n${title}`);
  await expect(tempo).toHaveText("Tempo czytania: 2,5 słowa na sekundę (10 słów w 4 s).");

  // Nauczyciel może zostawić krótszy czas: to jego decyzja, a ostrzeżenie zostaje na karcie.
  await code.fill(`rodzaj: plansza\nczas: 3\n${title}`);
  await card.getByRole("button", { name: "Zapisz moją wersję" }).click();
  // Po decyzji przychodzi następna scena, więc wracamy na taśmie do poprawionej.
  await expect(card).toContainText("scena 2 z 2");
  await page.getByRole("list", { name: "Sceny" }).getByRole("button", { name: /^Scena 1:/ }).click();
  await expect(card).toContainText("W filmiku (poprawiona przez Ciebie)");
  await expect(card.getByTestId("reading-tempo")).toContainText("Za szybko do czytania");
});
