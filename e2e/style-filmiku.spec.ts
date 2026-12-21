import { expect, test, type Locator } from "@playwright/test";
import { openFold } from "./fold";

/** Suma kontrolna obrazu na płótnie: czy podgląd się zmienił. */
const picture = (canvas: Locator) => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());

test("styl filmiku: nauczyciel wybiera go z miniatur, od razu widzi próbkę, a sceny i zapis idą za wyborem", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  const count = page.getByLabel("Ile scen?");
  await count.fill("2");
  await count.press("Tab");
  await page.getByLabel("Temat filmiku").fill("funkcja liniowa");
  await page.getByRole("button", { name: "Poproś AI o scenariusz" }).click();
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();
  const scene = page.getByTestId("scene-card").nth(1).locator("canvas");
  await expect(scene).toHaveAttribute("data-style", "spokojny");
  const before = await picture(scene);

  // Miniatury są różne między sobą, a wybór uruchamia próbkę.
  const look = await openFold(page, "settings-look");
  const picker = look.getByTestId("film-style-picker");
  const thumbs = picker.locator("[data-film-style] canvas");
  await expect(thumbs).toHaveCount(5);
  expect(new Set(await Promise.all([0, 1, 2, 3, 4].map((i) => picture(thumbs.nth(i))))).size).toBe(5);
  await picker.locator('[data-film-style="kronika"]').click();
  await expect(picker.getByTestId("film-style-hint")).toContainText("Kronika.");
  await expect(picker.getByRole("button", { name: "Pauza" })).toBeVisible();

  // Klawiatura: strzałka przechodzi do następnego stylu.
  await page.keyboard.press("ArrowRight");
  await expect(picker.locator('[data-film-style="kino"] input')).toBeChecked();
  await picker.locator('[data-film-style="zeszyt"]').click();

  await expect(scene).toHaveAttribute("data-style", "zeszyt");
  await expect.poll(() => picture(scene)).not.toBe(before);
  await page.reload();
  await expect(scene).toHaveAttribute("data-style", "zeszyt");

  const cards = page.getByTestId("scene-card");
  for (let i = 0; i < 2; i++) await cards.nth(i).getByRole("button", { name: /Akceptuj/ }).click();
  await expect(page.getByTestId("export-panel")).toContainText("styl „Zeszyt”");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Zapisz filmik (MP4)" }).click();
  expect((await downloading).suggestedFilename()).toMatch(/\.mp4$/);
  await expect(page.getByTestId("export-done")).toBeVisible();
  expect(errors).toEqual([]);
});

test("styl filmiku: przy ograniczonym ruchu w systemie próbka nie gra sama", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  const picker = (await openFold(page, "settings-look")).getByTestId("film-style-picker");
  await picker.locator('[data-film-style="dynamiczny"]').click();
  await expect(picker.getByTestId("film-style-hint")).toContainText("Dynamiczny.");
  await expect(picker.getByRole("button", { name: "Odtwórz" })).toBeVisible();
});
