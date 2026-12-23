import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import JSZip from "jszip";
import { openFold } from "./fold";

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
  await expect(page.getByTestId("slides-summary")).toContainText(`czeka na decyzję: ${slides}`);
}

/** Otwiera slajd o podanym numerze z taśmy pod dużym slajdem. */
const openSlide = (page: Page, no: number) => page.getByRole("button", { name: new RegExp(`^Slajd ${no}:`) }).click();

test("nauczyciel zmienia punkty w oś czasu, a aplikacja pilnuje kolejności dat", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newPresentation(page, "6");

  // AI dobiera układ do slajdu: schemat, porównanie i pytanie nie są już listą punktów.
  const big = page.getByTestId("slide-stage").getByTestId("slide-preview");
  for (const [no, layout] of [[2, "punkty"], [4, "schemat"], [6, "porownanie"], [7, "pytanie"]] as const) {
    await openSlide(page, no);
    await expect(big).toHaveAttribute("data-layout", layout);
  }
  await openSlide(page, 2);

  // Kliknięty tekst otwiera edytor od razu z kursorem w tym miejscu. Trzy wklejone linie to trzy punkty.
  const card = page.getByTestId("slide-card");
  const studio = page.getByTestId("slide-studio");
  const text = (name: string) => studio.getByTestId("studio-slide").getByRole("textbox", { name, exact: true });
  await card.getByText("✎ Popraw").click();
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
  // Po decyzji edytor się zamyka, a wybrany i z fokusem jest następny slajd, który czeka.
  await expect(studio).toHaveCount(0);
  await expect(card).toContainText("Slajd 3.");
  await expect(card.locator("header")).toBeFocused();
  await openSlide(page, 2);
  await expect(card).toContainText("W prezentacji (poprawiony przez Ciebie)");
  await expect(card.getByTestId("truth-box")).toContainText("zgadza się: 1");

  // Po odświeżeniu układ i treść zostają, a wersja AI jest dalej pod ręką.
  await page.reload();
  await openSlide(page, 2);
  await expect(big).toHaveAttribute("data-layout", "os-czasu");
  await expect(big).toContainText("unia w Krewie");
  await card.getByText("Pokaż wersję zaproponowaną przez AI").click();
  await expect(card.getByTestId("slide-preview").last()).toHaveAttribute("data-layout", "punkty");
  expect(errors).toEqual([]);
});

test("prezentacja z układami: PowerPoint z kształtami i filmik bez pisania kodu", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newPresentation(page, "6");
  // Po każdej decyzji otwiera się następny czekający slajd, więc wystarczy klikać ten sam przycisk.
  for (let left = 6; left > 0; left--) {
    await expect(page.getByTestId("slides-summary")).toContainText(`czeka na decyzję: ${left}`);
    await page.getByRole("button", { name: /^✓ Akceptuj/ }).click();
  }
  await page.getByRole("button", { name: "Dalej: pobranie" }).click();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz PowerPoint (PPTX)" }).click();
  const zip = await JSZip.loadAsync(await readFile(await (await downloading).path()));
  expect(await zip.files["ppt/slides/slide4.xml"].async("string")).toContain('<a:tailEnd type="triangle"');
  expect(await zip.files["ppt/slides/slide6.xml"].async("string")).toContain("<a:tbl>");
  expect(await zip.files["ppt/slides/slide7.xml"].async("string")).not.toContain("Poprawna odpowiedź");
  expect(await zip.files["ppt/notesSlides/notesSlide7.xml"].async("string")).toContain("Poprawna odpowiedź");

  await openFold(page, "deck-video");
  await page.getByRole("button", { name: "Zrób filmik z tej prezentacji" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  await expect(page.getByTestId("from-presentation")).toContainText("Unia lubelska");
  await expect(page.getByLabel("Tytuł filmiku")).toHaveValue("Unia lubelska");
  // Filmik z prezentacji otwiera się na zapisie: cały da się obejrzeć i zapisać.
  await expect(page.getByTestId("film-player").locator("canvas")).toBeVisible();
  await expect(page.getByTestId("export-panel").getByRole("button", { name: "Pobierz filmik (MP4)" })).toBeEnabled();
  // 7 slajdów, a porównanie to dwie sceny. Wszystkie mają już decyzję ze slajdów.
  await page.getByRole("button", { name: /krok 2/ }).click();
  await expect(page.getByTestId("scenes-summary")).toContainText("W filmiku: 8 z 8");
  await expect(page.getByTestId("scenes-summary")).not.toContainText("czeka na decyzję");
  await page.getByRole("button", { name: /^Scena 4:/ }).click();
  await expect(page.getByTestId("scene-card")).toContainText("W filmiku (ze slajdu 4)");

  // Link prowadzi z powrotem do prezentacji, a stamtąd w menu są też filmiki.
  await page.getByTestId("from-presentation").getByRole("link").click();
  await page.waitForURL(/\/prezentacje\/.+/);
  await page.getByRole("link", { name: "Wróć: Prezentacje" }).click();
  await expect(page.getByRole("navigation", { name: "Główne menu" }).getByRole("link", { name: "Filmiki" })).toBeVisible();
  expect(errors).toEqual([]);
});
