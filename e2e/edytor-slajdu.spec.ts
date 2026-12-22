import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import JSZip from "jszip";

/**
 * Edytor slajdu na cały ekran, klikany jak przez nauczyciela: kliknięcie w tekst, opcje nad slajdem,
 * własna ramka i strzałka, cofanie, a na końcu to samo w pliku PowerPoint.
 */

async function openPresentation(page: Page) {
  await page.goto("/prezentacje");
  await page.getByRole("button", { name: "+ Nowa prezentacja" }).click();
  await page.waitForURL(/\/prezentacje\/.+/);
  await page.getByLabel("Tytuł prezentacji").fill("Unia lubelska");
  await page.getByLabel("Temat lekcji").fill("unia lubelska");
  await page.getByLabel("Ile slajdów z treścią?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o konspekt" }).click();
  await page.getByRole("button", { name: "Zatwierdzam konspekt" }).click();
  await expect(page.getByRole("button", { name: /^✓ Akceptuj/ })).toHaveCount(2);
}

async function drag(page: Page, from: Locator, dx: number, dy: number) {
  const b = (await from.boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
}

test("pisanie na slajdzie, opcje elementu, własna ramka i strzałka trafiają do PowerPointa", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openPresentation(page);
  const studio = page.getByTestId("slide-studio");
  const slide = studio.getByTestId("studio-slide");
  const toolbar = studio.getByTestId("studio-toolbar");
  const text = (name: string) => slide.getByRole("textbox", { name, exact: true });

  // Kliknięcie punktu w podglądzie: edytor otwarty, kursor w tym punkcie, nad slajdem jego opcje.
  await page.getByTestId("slide-card").first().locator('[data-part="item:0"]').click();
  await expect(text("Punkt 1")).toBeFocused();
  await expect(studio.getByTestId("studio-part")).toHaveText("Punkt 1");
  const points = await slide.locator('[data-edit^="item:"]').count();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Sejm walny w Lublinie");
  await expect(text("Punkt 2")).toHaveText("Sejm walny w Lublinie");
  await expect(slide.locator('[data-edit^="item:"]')).toHaveCount(points + 1);

  // Opcje dotyczą zaznaczonego elementu i nie zabierają kursora.
  const size = Number(await studio.getByTestId("studio-size").textContent());
  await toolbar.getByRole("button", { name: "Większe litery" }).click();
  expect(Number(await studio.getByTestId("studio-size").textContent())).toBeGreaterThan(size);
  await toolbar.getByRole("button", { name: "Zakreślacz" }).click();
  await page.keyboard.press("Control+b");
  await expect(toolbar.getByRole("button", { name: "Pogrubienie" })).toHaveAttribute("aria-pressed", "true");
  await expect(text("Punkt 2")).toBeFocused();

  // Ramka: pisanie, przeciąganie myszą i dosuwanie strzałkami.
  await studio.getByRole("button", { name: "Ramka", exact: true }).click();
  await page.keyboard.type("Na sprawdzian!");
  const frame = slide.locator('[data-part^="extra:"]').first();
  const before = (await frame.boundingBox())!;
  await drag(page, slide.locator(".studio-move"), -120, -60);
  const after = (await frame.boundingBox())!;
  expect(after.x).toBeLessThan(before.x - 60);
  expect(after.y).toBeLessThan(before.y - 30);
  await page.keyboard.press("ArrowRight");
  expect((await frame.boundingBox())!.x).toBeGreaterThan(after.x);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  expect((await frame.boundingBox())!.x).toBeCloseTo(before.x, 0);

  // Strzałka w górę: koniec ciągnięty za kropkę.
  await studio.getByRole("button", { name: "Strzałka", exact: true }).click();
  await drag(page, slide.locator('[data-grip="end"]'), -40, -90);

  // Esc kończy pisanie, Delete usuwa cały element, a „Cofnij” go oddaje.
  await text("Punkt 1").click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Delete");
  await expect(slide.locator('[data-edit^="item:"]')).toHaveCount(points);
  await studio.getByRole("button", { name: "Cofnij" }).click();
  await expect(slide.locator('[data-edit^="item:"]')).toHaveCount(points + 1);
  await expect(studio.getByTestId("studio-status")).toHaveText("Zapisane");

  // „Wstecz” zamyka edytor, a nie prezentację. Zmiany są, ale decyzja dalej należy do nauczyciela.
  await page.goBack();
  await expect(studio).toHaveCount(0);
  const card = page.getByTestId("slide-card").first();
  await expect(card).toContainText("Czeka na Twoją decyzję (z Twoimi zmianami)");
  await expect(card.getByTestId("slide-preview").first()).toContainText("Na sprawdzian!");
  await card.getByRole("button", { name: /^✓ Akceptuj/ }).click();
  await expect(card).toContainText("W prezentacji (poprawiony przez Ciebie)");

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz PowerPoint (PPTX)" }).click();
  const zip = await JSZip.loadAsync(await readFile(await (await downloading).path()));
  const xml = await zip.files["ppt/slides/slide2.xml"].async("string");
  expect(xml).toContain("Na sprawdzian!");
  expect(xml).toMatch(/<a:highlight>[\s\S]*Sejm walny w Lublinie/);
  expect(xml).toMatch(/flipV="1"[\s\S]*tailEnd type="triangle"/);
  expect(errors).toEqual([]);
});

test("niedokończony układ nie znika po cichu, a na telefonie edytor mieści się na ekranie", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPresentation(page);
  await page.getByTestId("slide-card").nth(1).getByRole("button", { name: "✎ Edytuj" }).click();
  const studio = page.getByTestId("slide-studio");
  // Na telefonie pola z treścią są od razu otwarte, bo litery na slajdzie są małe.
  await expect(studio.getByLabel("Tytuł slajdu", { exact: true }).last()).toBeVisible();
  expect(await studio.evaluate((d) => [...d.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".studio-strip, .studio-toolbar")).length)).toBe(0);

  await studio.getByText("Porównanie", { exact: true }).click();
  await expect(studio.getByTestId("studio-status")).toContainText("Jeszcze niezapisane");
  await studio.getByRole("button", { name: "← Wróć do prezentacji" }).click();
  await expect(studio.getByRole("alertdialog")).toContainText("Slajd jest niedokończony.");
  await studio.getByRole("button", { name: "Dokończę" }).click();
  await studio.getByRole("textbox", { name: "Nagłówek lewej kolumny" }).fill("Przed unią");
  await studio.getByRole("textbox", { name: "Nagłówek prawej kolumny" }).fill("Po unii");
  await expect(studio.getByTestId("studio-status")).toHaveText("Zapisane");
  await studio.getByRole("button", { name: "← Wróć do prezentacji" }).click();
  await expect(studio).toHaveCount(0);
  await expect(page.getByTestId("slide-card").nth(1).getByTestId("slide-preview").first()).toHaveAttribute("data-layout", "porownanie");
});
