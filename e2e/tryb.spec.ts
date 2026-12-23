import { expect, test } from "@playwright/test";
import { newExam, openTask } from "./zadanie";

/** Nauczyciel testujący prototyp nie może wziąć szablonów za pracę AI: pasek trybu jest na każdej stronie. */
test("pasek trybu próbnego na każdej stronie", async ({ page }) => {
  for (const path of ["/", "/klasowki", "/prezentacje", "/filmiki", "/profil"]) {
    await page.goto(path);
    await expect(page.getByTestId("ai-mode")).toHaveText(
      "Tryb próbny: treści to szablony, nie prawdziwe AI. Sprawdzisz tu przebieg pracy, ale nie jakość treści.",
    );
  }
});

test("w trybie próbnym karta mówi „Szablon”, także po akceptacji", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("np.ui.welcomed", "true"));
  await newExam(page);
  await page.getByRole("textbox", { name: "Temat", exact: true }).fill("unia lubelska");
  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  const cards = page.getByTestId("inbox-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.first().getByTestId("proposal-badge")).toHaveText("Szablon z trybu próbnego");
  await cards.first().getByRole("button", { name: /Akceptuj/ }).click();
  await expect(await openTask(page)).toContainText("Z szablonu, zaakceptowane");
});
