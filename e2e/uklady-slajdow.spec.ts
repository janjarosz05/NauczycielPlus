import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import JSZip from "jszip";

/**
 * Układy slajdu i filmik z prezentacji, klikane jak przez nauczyciela: AI proponuje różne układy,
 * nauczyciel zmienia listę punktów w oś czasu, a gotowa prezentacja zamienia się w filmik bez pisania kodu.
 */

async function newPresentation(page: Page, slides: string) {
  await page.goto("/prezentacje");
  await page.getByRole("button", { name: "+ Nowa prezentacja" }).click();
  await page.waitForURL(/\/prezentacje\/.+/);
  await page.getByLabel("Tytuł prezentacji").fill("Unia lubelska");
  await page.getByLabel("Temat lekcji").fill("unia lubelska");
  await page.getByLabel("Ile slajdów z treścią?").fill(slides);
  await page.getByRole("button", { name: "Poproś AI o konspekt" }).click();
  await expect(page.getByTestId("outline-item")).toHaveCount(Number(slides));
  await page.getByRole("button", { name: "Zatwierdzam konspekt" }).click();
  await expect(page.getByRole("button", { name: /^✓ Akceptuj/ })).toHaveCount(Number(slides));
}

test("nauczyciel zmienia punkty w oś czasu, a aplikacja pilnuje kolejności dat", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newPresentation(page, "6");

  // AI dobiera układ do slajdu: schemat, porównanie i pytanie nie są już listą punktów.
  const preview = (i: number) => page.getByTestId("slide-card").nth(i).getByTestId("slide-preview").first();
  await expect(preview(0)).toHaveAttribute("data-layout", "punkty");
  await expect(preview(2)).toHaveAttribute("data-layout", "schemat");
  await expect(preview(4)).toHaveAttribute("data-layout", "porownanie");
  await expect(preview(5)).toHaveAttribute("data-layout", "pytanie");

  // Kliknięty tekst otwiera edytor od razu z kursorem w tym miejscu. Trzy wklejone linie to trzy punkty.
  const card = page.getByTestId("slide-card").first();
  const studio = page.getByTestId("slide-studio");
  const text = (name: string) => studio.getByTestId("studio-slide").getByRole("textbox", { name, exact: true });
  await card.getByText("✎ Edytuj").click();
  await studio.getByTestId("studio-fields").locator("summary").click();
  await studio.getByLabel("Punkty na slajdzie (każdy w osobnej linii)").fill("1569 – unia lubelska\n1385 – unia w Krewie\npierwszy wspólny sejm");
  await studio.getByText("Oś czasu", { exact: true }).click();
  // Daty z punktów same trafiły na oś. Brakuje jednej, więc slajdu nie da się jeszcze przyjąć.
  await expect(text("Data 1")).toHaveText("1569");
  await expect(text("Wydarzenie 2")).toHaveText("unia w Krewie");
  await expect(studio.getByTestId("studio-status")).toContainText("Każde wydarzenie potrzebuje daty i opisu.");
  await expect(studio.getByRole("button", { name: /^✓ Akceptuj/ })).toBeDisabled();
  await text("Data 3").fill("1570");
  await expect(studio.getByTestId("studio-status")).toHaveText("Zapisane");

  // Kontrola widzi, że 1385 jest po 1569. Wystarczy przestawić wydarzenie o jedno miejsce.
  await expect(studio.getByTestId("truth-box")).toContainText("1 problem");
  await text("Data 2").click();
  await studio.getByRole("button", { name: "Przesuń wcześniej" }).click();
  await expect(text("Data 1")).toHaveText("1385");
  await expect(text("Data 1")).toBeFocused();
  await expect(studio.getByTestId("truth-box")).not.toContainText("problem");
  await expect(studio.getByTestId("truth-box")).toContainText("zgadza się: 1");
  await studio.getByRole("button", { name: "✓ Akceptuj moją wersję" }).click();
  // Edytor sam przechodzi do następnego slajdu, który czeka na decyzję.
  await expect(studio.getByRole("heading", { name: /Slajd 3/ })).toBeVisible();
  await studio.getByRole("button", { name: "← Wróć do prezentacji" }).click();
  await expect(studio).toHaveCount(0);
  await expect(card).toContainText("W prezentacji (poprawiony przez Ciebie)");
  await expect(card.getByTestId("truth-box")).toContainText("zgadza się: 1");

  // Po odświeżeniu układ i treść zostają, a wersja AI jest dalej pod ręką.
  await page.reload();
  await expect(preview(0)).toHaveAttribute("data-layout", "os-czasu");
  await expect(preview(0)).toContainText("unia w Krewie");
  await card.getByText("Pokaż wersję zaproponowaną przez AI").click();
  await expect(card.getByTestId("slide-preview").nth(1)).toHaveAttribute("data-layout", "punkty");
  expect(errors).toEqual([]);
});

test("prezentacja z układami: PowerPoint z kształtami i filmik bez pisania kodu", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newPresentation(page, "6");
  for (let left = 6; left > 0; left--) {
    await expect(page.getByRole("button", { name: /^✓ Akceptuj/ })).toHaveCount(left);
    await page.getByRole("button", { name: /^✓ Akceptuj/ }).first().click();
  }

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz PowerPoint (PPTX)" }).click();
  const zip = await JSZip.loadAsync(await readFile(await (await downloading).path()));
  expect(await zip.files["ppt/slides/slide4.xml"].async("string")).toContain('<a:tailEnd type="triangle"');
  expect(await zip.files["ppt/slides/slide6.xml"].async("string")).toContain("<a:tbl>");
  expect(await zip.files["ppt/slides/slide7.xml"].async("string")).not.toContain("Poprawna odpowiedź");
  expect(await zip.files["ppt/notesSlides/notesSlide7.xml"].async("string")).toContain("Poprawna odpowiedź");

  await page.getByRole("button", { name: "Zrób filmik z tej prezentacji" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  await expect(page.getByTestId("from-presentation")).toContainText("Unia lubelska");
  await expect(page.getByLabel("Tytuł filmiku")).toHaveValue("Unia lubelska");
  // 7 slajdów, a porównanie to dwie sceny. Wszystkie mają już decyzję ze slajdów, więc cały filmik da się obejrzeć.
  await expect(page.getByTestId("scenes-summary")).toContainText("W filmiku: 8 z 8");
  await expect(page.getByTestId("scenes-summary")).toContainText("czeka na decyzję: 0");
  await expect(page.getByTestId("scene-card").nth(3)).toContainText("W filmiku (ze slajdu 4)");
  const panel = page.getByTestId("export-panel");
  await expect(panel.locator("canvas")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Zapisz filmik (MP4)" })).toBeEnabled();

  // Filmiki są teraz w menu, a link prowadzi z powrotem do prezentacji.
  await expect(page.getByRole("navigation", { name: "Główne menu" }).getByRole("link", { name: "Filmiki" })).toBeVisible();
  await page.getByTestId("from-presentation").getByRole("link").click();
  await page.waitForURL(/\/prezentacje\/.+/);
  expect(errors).toEqual([]);
});
