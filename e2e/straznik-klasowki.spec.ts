import { expect, test } from "@playwright/test";
import { chooseOption } from "./lista";
import { fillKey, newExam, openOwnTaskForm } from "./zadanie";

/** Strażnik liczy rachunki w kluczu klasówki na żywo, a zły klucz zostaje widoczny także po zapisaniu. */
test("strażnik klucza w zadaniu zamkniętym", async ({ page }) => {
  await newExam(page);

  await openOwnTaskForm(page);
  await chooseOption(page, "Typ zadania", "Zamknięte (ABCD)");
  await page.getByLabel("Treść zadania").fill("Ile to 3 · 4 + 2?");
  for (const [letter, text] of [["A", "12"], ["B", "14"], ["C", "20"], ["D", "18"]]) {
    await page.getByLabel(`Odpowiedź ${letter}`).fill(text);
  }
  const guard = page.getByTestId("truth-box");

  await fillKey(page, "zamkniete", "A");
  await expect(guard).toContainText(
    "Zaznaczona odpowiedź A (12) jest błędna: 3 · 4 + 2 = 14, czyli poprawna jest odpowiedź B.",
  );
  await fillKey(page, "zamkniete", "B");
  await expect(guard).toContainText("zgadza się: 1");
  await expect(guard).not.toContainText("✗");

  // Zapisany zły klucz: strażnik zostaje przy zadaniu w klasówce.
  await fillKey(page, "zamkniete", "C");
  await page.getByRole("button", { name: "Dodaj do klasówki" }).click();
  const item = page.getByTestId("exam-item");
  await expect(item.getByTestId("truth-box")).toContainText("Zaznaczona odpowiedź C (20) jest błędna");
  // Uwagę widać też bez rozwijania zadania i na marginesie kartki.
  await expect(item.locator(".item-head")).toContainText("kontrola ma uwagę");
  await expect(page.getByTestId("sheet").locator(".sheet-flag")).toBeVisible();
});
