import { expect, type Locator, type Page } from "@playwright/test";

/** Lista rozwijana aplikacji (components/controls/Select): klik otwiera ją, klik w nazwę wybiera. */
export async function chooseOption(scope: Page | Locator, list: string, option: string) {
  const box = scope.getByRole("combobox", { name: list });
  await box.click();
  await scope.getByRole("option", { name: option }).click();
  await expect(box).toHaveText(option);
}
