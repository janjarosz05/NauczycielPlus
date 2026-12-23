import { expect, test, type Page } from "@playwright/test";
import { newExam } from "./zadanie";

/**
 * Błąd AI nigdy nie gaśnie po cichu: w każdym module jest komunikat i „Spróbuj jeszcze raz”.
 * Awarię zamawiamy w udawanym AI przez localStorage (np.debug.aiFail = ile kolejnych zapytań ma się nie udać).
 */
async function failNextAiCalls(page: Page, n = 1) {
  await page.evaluate((count) => localStorage.setItem("np.debug.aiFail", String(count)), n);
}

async function retry(page: Page) {
  const alert = page.getByTestId("ai-error");
  await expect(alert).toHaveCount(1);
  await expect(alert).toContainText("Brak połączenia z AI. Sprawdź internet i spróbuj jeszcze raz.");
  await alert.getByRole("button", { name: "Spróbuj jeszcze raz" }).click();
  await expect(alert).toHaveCount(0);
}

test("klasówka: propozycje i inne zadanie za odrzucone", async ({ page }) => {
  await newExam(page);
  await page.getByRole("textbox", { name: "Temat", exact: true }).fill("ułamki zwykłe");
  await page.getByLabel("Ile propozycji?").fill("2");

  await failNextAiCalls(page);
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  await retry(page);
  await expect(page.getByTestId("inbox-summary")).toHaveText("Czeka na Twoją decyzję: 2");

  // Odrzucenie prosi AI o inne zadanie; gdy AI zawiedzie, nauczyciel widzi to i ponawia.
  await failNextAiCalls(page);
  await page.getByRole("button", { name: "✗ Odrzuć" }).first().click();
  await page.getByRole("button", { name: "Odrzuć i poproś o inne" }).click();
  await expect(page.getByTestId("inbox-summary")).toHaveText("Czeka na Twoją decyzję: 1");
  await expect(page.getByTestId("ai-error")).toContainText("Nie udało się ułożyć innego zadania za odrzucone.");
  await retry(page);
  await expect(page.getByTestId("inbox-summary")).toHaveText("Czeka na Twoją decyzję: 2");
  // Nowe zadanie stoi na miejscu odrzuconego i mówi, skąd się wzięło.
  await expect(page.getByTestId("inbox-card").first()).toContainText("Za odrzucone:");
});

test("prezentacja: konspekt i slajd", async ({ page }) => {
  await page.goto("/prezentacje");
  await page.getByRole("button", { name: "+ Nowa prezentacja" }).click();
  await page.waitForURL(/\/prezentacje\/.+/);
  await page.getByLabel("Temat lekcji").fill("fotosynteza");
  await page.getByLabel("Ile slajdów z treścią?").fill("2");

  await failNextAiCalls(page);
  await page.getByRole("button", { name: "Poproś AI o konspekt" }).click();
  await retry(page);
  await expect(page.getByTestId("outline-item")).toHaveCount(2);

  await failNextAiCalls(page);
  await page.getByRole("button", { name: "Zatwierdzam konspekt" }).click();
  await retry(page);
  await expect(page.getByTestId("slides-summary")).toContainText("czeka na decyzję: 2");
});

test("filmik: scenariusz i scena", async ({ page }) => {
  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  await page.getByLabel("Temat filmiku").fill("funkcja liniowa");
  await page.getByLabel("Ile scen?").fill("2");

  await failNextAiCalls(page);
  await page.getByRole("button", { name: "Poproś AI o scenariusz" }).click();
  await retry(page);
  await expect(page.getByTestId("storyboard-item")).toHaveCount(2);

  await failNextAiCalls(page);
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();
  await retry(page);
  await expect(page.getByRole("list", { name: "Sceny" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByTestId("scene-player").locator("canvas")).toBeVisible();
});
