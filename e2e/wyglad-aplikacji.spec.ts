import { expect, test } from "@playwright/test";

/** Wygląd samej aplikacji: zdanie na biurku, materiały na blacie, usuwanie z menu „⋮” i trzy wyglądy. */

test("pusta kartka z biurka, materiał na stronie startowej i usuwanie z menu ⋮", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("np.ui.welcomed", "true"));
  await page.goto("/");
  await page.getByRole("button", { name: "Zacznij od pustej kartki" }).click();
  await page.waitForURL(/\/klasowki\/[^?]+$/);

  // W edytorze nie ma górnego paska, więc wracamy adresem.
  await page.goto("/");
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

test("wygląd aplikacji: noc zostaje po przeładowaniu, jasne biurko wraca", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-ui-theme", "desk");

  await page.getByRole("button", { name: /^Wygląd aplikacji/ }).click();
  await page.getByRole("button", { name: /^Noc/ }).click();
  await expect(html).toHaveAttribute("data-ui-theme", "dark");

  await page.reload();
  await expect(html).toHaveAttribute("data-ui-theme", "dark");

  await page.getByRole("button", { name: /^Wygląd aplikacji/ }).click();
  await page.getByRole("button", { name: /^Jasne biurko/ }).click();
  await expect(html).toHaveAttribute("data-ui-theme", "light");
});
