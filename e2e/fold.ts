import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Rzadziej używane ustawienia siedzą w zwijanych sekcjach (<details>). Nauczyciel klika ich nagłówek,
 * żeby je rozwinąć; test robi to samo. Gdy sekcja jest już otwarta, nic nie klika.
 */
export async function openFold(scope: Page | Locator, testId: string): Promise<Locator> {
  const fold = scope.getByTestId(testId);
  if (!(await fold.evaluate((el) => (el as HTMLDetailsElement).open))) {
    await fold.locator(":scope > summary").click();
  }
  await expect(fold).toHaveAttribute("open", "");
  return fold;
}
