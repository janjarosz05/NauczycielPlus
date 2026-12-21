import { expect, test } from "@playwright/test";

/** Wygląd samej aplikacji: menu „Utwórz”, siatka materiałów, usuwanie z menu „⋮” i motyw jasny/ciemny. */

test("menu „Utwórz”, materiał na stronie startowej i usuwanie z menu ⋮", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Utwórz" }).click();
  await page.getByRole("button", { name: /^Klasówka/ }).click();
  await page.waitForURL(/\/klasowki\/.+/);

  await page.getByRole("link", { name: "PoGodzinach, strona startowa" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  const grid = page.getByTestId("material-grid");
  await expect(grid.getByRole("link", { name: "Nowa klasówka" })).toBeVisible();
  await expect(grid).toContainText("Klasówka · ");

  await page.getByRole("navigation", { name: "Główne menu" }).getByRole("link", { name: "Klasówki" }).click();
  await page.waitForURL(/\/klasowki$/);
  await page.getByRole("button", { name: "Więcej: Nowa klasówka" }).click();
  await page.getByRole("button", { name: "Zrób kopię" }).click();
  await expect(page.getByRole("link", { name: "Nowa klasówka (kopia)", exact: true })).toBeVisible();
  for (const title of ["Nowa klasówka (kopia)", "Nowa klasówka"]) {
    await page.getByRole("button", { name: `Więcej: ${title}`, exact: true }).click();
    await page.getByRole("button", { name: "Usuń…" }).click();
    // Domyślnie fokus stoi na „Nie”, żeby Enter niczego nie usunął.
    await expect(page.getByRole("button", { name: "Nie", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Tak, usuń" }).click();
  }
  await expect(page.getByText("Nie masz jeszcze żadnej klasówki.")).toBeVisible();
});

test("wygląd aplikacji: ciemny (grafit) zostaje po przeładowaniu, jasny wraca", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-ui-theme", "light");

  await page.getByRole("button", { name: /^Wygląd aplikacji/ }).click();
  await page.getByRole("radio", { name: /Ciemny: grafit/ }).click();
  await expect(html).toHaveAttribute("data-ui-theme", "dark");

  await page.reload();
  await expect(html).toHaveAttribute("data-ui-theme", "dark");

  await page.getByRole("button", { name: /^Wygląd aplikacji/ }).click();
  await page.getByRole("radio", { name: /^Jasny/ }).click();
  await expect(html).toHaveAttribute("data-ui-theme", "light");
});
