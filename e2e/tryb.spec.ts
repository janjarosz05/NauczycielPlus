import { expect, test } from "@playwright/test";

/** Nauczyciel testujący prototyp nie może wziąć szablonów za pracę AI: pasek trybu jest na każdej stronie. */
test("pasek trybu próbnego na każdej stronie", async ({ page }) => {
  for (const path of ["/", "/klasowki", "/prezentacje", "/filmiki", "/profil"]) {
    await page.goto(path);
    await expect(page.getByTestId("ai-mode")).toHaveText(
      "Tryb próbny: treści to szablony, nie prawdziwe AI. Sprawdzisz tu przebieg pracy, ale nie jakość treści.",
    );
  }
});
