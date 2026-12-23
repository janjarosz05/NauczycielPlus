import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

/**
 * Najważniejsza ścieżka modułu filmików, klikana jak przez nauczyciela:
 * temat → scenariusz od AI → zatwierdzenie → sceny od AI → decyzja o każdej → pobranie MP4.
 * Na końcu sprawdza bajty pliku: to ma być prawdziwy kontener MP4 z obrazem H.264.
 */
test("filmik od tematu do MP4", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);

  const count = page.getByLabel("Ile scen?");
  await count.fill("3");
  await count.press("Tab");
  await expect(count).toHaveValue("3");
  await page.getByLabel("Tytuł filmiku").fill("Funkcja liniowa w trzech scenach");
  await page.getByLabel("Temat filmiku").fill("funkcja liniowa");

  await page.getByRole("button", { name: "Poproś AI o scenariusz" }).click();
  await expect(page.getByTestId("storyboard-item")).toHaveCount(3);
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();

  // Każda scena dostaje od AI kod i podgląd; żadna nie trafia do filmu bez decyzji.
  const card = page.getByTestId("scene-card");
  const scenes = page.getByRole("list", { name: "Sceny" }).getByRole("button");
  const steps = page.getByRole("navigation", { name: "Etapy" });
  await expect(scenes).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await scenes.nth(i).click();
    await expect(card).toContainText(`scena ${i + 1} z 3`);
    await expect(page.getByTestId("scene-player").locator("canvas")).toBeVisible();
  }
  const save = page.getByRole("button", { name: "Pobierz filmik (MP4)" });
  await steps.getByRole("button", { name: "Pobranie" }).click();
  await expect(save).toBeDisabled();

  await steps.getByRole("button", { name: "Sceny" }).click();
  await scenes.nth(0).click();
  for (let i = 0; i < 3; i++) {
    // Po decyzji sama przychodzi następna czekająca scena.
    await expect(card).toContainText(`scena ${i + 1} z 3`);
    await card.getByRole("button", { name: /Akceptuj/ }).click();
  }
  await steps.getByRole("button", { name: "Pobranie" }).click();
  await expect(page.getByTestId("export-panel")).toContainText("Do filmiku trafiają 3 sceny");

  const downloading = page.waitForEvent("download");
  await save.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.mp4$/);
  await expect(page.getByTestId("export-done")).toContainText("MP4 (H.264)");

  const bytes = await readFile(await download.path());
  expect(bytes.length).toBeGreaterThan(20_000);
  expect(bytes.subarray(4, 8).toString("latin1")).toBe("ftyp");
  expect(bytes.includes("moov")).toBe(true);
  expect(bytes.includes("avc1")).toBe(true);

  expect(errors).toEqual([]);
});
