import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import JSZip from "jszip";
import { openFold } from "./fold";

/**
 * Własny motyw, klikany jak przez nauczyciela: układa go w profilu z kolorów szkoły, aplikacja
 * pokazuje, co byłoby nieczytelne, i proponuje poprawkę, a nauczyciel decyduje. Potem motyw działa
 * jak gotowy: w podglądzie, w pliku PPTX i w filmiku. Zmiana i usunięcie obejmują materiały, które go mają.
 */
const theme = (scope: Page | Locator, id: string) => scope.locator(`[data-theme-option="${id}"]`);
const background = (el: Locator) => el.evaluate((node) => getComputedStyle(node).backgroundColor);
/** Kolor piksela w lewym górnym rogu płótna sceny: tam jest samo tło. */
const corner = (canvas: Locator) =>
  canvas.evaluate((node) => Array.from((node as HTMLCanvasElement).getContext("2d")!.getImageData(6, 6, 1, 1).data.slice(0, 3)));

async function setColor(editor: Locator, label: string, hex: string) {
  await editor.getByLabel(`${label}, kod koloru`).fill(hex);
}

/** Układa w profilu motyw „Barwy szkoły” (granat i złoto, krój klasyczny) i zwraca jego id. */
async function makeSchoolTheme(page: Page) {
  await page.goto("/profil");
  await openFold(page, "own-themes-fold");
  await page.getByRole("button", { name: "+ Ułóż własny motyw" }).click();
  const editor = page.getByTestId("own-theme-editor");
  await editor.getByLabel("Nazwa motywu").fill("Barwy szkoły");
  await setColor(editor, "Tło", "#FFFFFF");
  await setColor(editor, "Tekst", "#1B1B3A");
  await setColor(editor, "Kolor przewodni", "#F2C94C");
  await setColor(editor, "Drugi kolor", "#7A0019");
  await setColor(editor, "Slajd tytułowy", "#14213D");
  await editor.getByText("Klasyczny (Georgia)").click();
  await editor.getByText("Pasek z lewej").click();
  return editor;
}

test("własny motyw: kolory szkoły, poprawka czytelności jednym kliknięciem i ten sam motyw w pliku PPTX", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const editor = await makeSchoolTheme(page);
  // Złoto na białym ginie: aplikacja mówi to wprost i nie pozwala zapisać, ale niczego nie zmienia sama.
  const problems = editor.getByTestId("own-theme-problems");
  await expect(problems).toContainText("Kolor przewodni ginie na tle");
  await expect(problems).toContainText("potrzeba co najmniej 4,5 : 1");
  await expect(editor.getByRole("button", { name: "Zapisz motyw" })).toBeDisabled();
  await expect(editor.getByLabel("Kolor przewodni, kod koloru")).toHaveValue("#F2C94C");
  // Enter w polu edytora nie zapisuje motywu z problemem ani nie zamyka edytora.
  await editor.getByLabel("Nazwa motywu").press("Enter");
  await expect(editor).toBeVisible();
  await expect(page.getByTestId("own-themes")).not.toContainText("Zapisano motyw");

  // Nauczyciel przyjmuje propozycję: ciemniejsze złoto, reszta kolorów bez zmian.
  await expect(editor.getByTestId("own-theme-fix")).toContainText("#F2C94C");
  await editor.getByRole("button", { name: "Użyj propozycji" }).click();
  await expect(problems).toHaveCount(0);
  const accent = await editor.getByLabel("Kolor przewodni, kod koloru").inputValue();
  expect(accent).toMatch(/^#[0-9A-F]{6}$/);
  expect(accent).not.toBe("#F2C94C");
  await expect(editor.getByLabel("Tekst, kod koloru")).toHaveValue("#1B1B3A");
  await editor.getByRole("button", { name: "Zapisz motyw" }).click();
  await expect(page.getByTestId("own-themes")).toContainText("Zapisano motyw „Barwy szkoły”");

  // Motyw jest teraz na liście obok gotowych. Nauczyciel ustawia go jako motyw na start.
  const looks = page.getByTestId("looks");
  const own = looks.getByTestId("theme-picker").locator('[data-theme-option^="wlasny-"]');
  await expect(own).toHaveCount(1);
  const ownId = (await own.getAttribute("data-theme-option"))!;
  await own.click();
  await expect(looks.getByTestId("theme-hint")).toContainText("Barwy szkoły.");
  await expect(page.getByTestId("profile-saved")).toContainText("Zmiany zapisują się same");
  await page.reload();
  await expect(theme(page.getByTestId("looks"), ownId).locator("input")).toBeChecked();

  // Nowa prezentacja ma ten motyw w podglądzie…
  await page.goto("/prezentacje");
  await page.getByRole("button", { name: "+ Nowa prezentacja" }).click();
  await page.waitForURL(/\/prezentacje\/.+/);
  await page.getByLabel("Tytuł prezentacji").fill("Nasza szkoła");
  await page.getByLabel("Temat lekcji").fill("historia szkoły");
  await page.getByLabel("Ile slajdów z treścią?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o konspekt" }).click();
  await page.getByRole("button", { name: "Zatwierdzam konspekt" }).click();
  await page.getByTestId("slide-card").getByRole("button", { name: /Akceptuj/ }).click();
  await page.getByRole("navigation", { name: "Etapy" }).getByRole("button", { name: "Pobranie" }).click();
  const cover = page.getByTestId("deck-table").getByTestId("slide-preview").first();
  await expect(cover).toHaveAttribute("data-theme", ownId);
  await expect(theme(await openFold(page, "settings-look"), ownId).locator("input")).toBeChecked();
  expect(await background(cover.locator("div").first())).toBe("rgb(20, 33, 61)");

  // …i w pliku: kolory, krój i pasek z lewej w kolorze przewodnim.
  await expect(page.getByText("w motywie „Barwy szkoły”")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz PowerPoint (PPTX)" }).click();
  const zip = await JSZip.loadAsync(await readFile(await (await downloading).path()));
  const xml = (
    await Promise.all(
      Object.keys(zip.files)
        .filter((name) => /^ppt\/(slides|slideMasters|slideLayouts)\/[^/]+\.xml$/.test(name))
        .map((name) => zip.files[name].async("string")),
    )
  ).join("\n");
  expect(xml).toContain("14213D"); // tło slajdu tytułowego
  expect(xml).toContain("1B1B3A"); // tekst
  expect(xml).toContain(accent.slice(1)); // poprawiony kolor przewodni
  expect(xml).not.toContain("F2C94C"); // pierwotne złoto nie trafiło do pliku
  expect(xml).toContain('typeface="Georgia"');
  expect(errors).toEqual([]);
});

test("własny motyw: zmiana obejmuje filmik, który go ma, a po usunięciu filmik wraca do motywu z profilu", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const editor = await makeSchoolTheme(page);
  await setColor(editor, "Kolor przewodni", "#003B8E");
  await editor.getByRole("button", { name: "Zapisz motyw" }).click();
  const ownId = (await page.locator('[data-own-theme^="wlasny-"]').getAttribute("data-own-theme"))!;

  // Filmik z tym motywem: tło sceny jest białe jak w motywie.
  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  const videoUrl = page.url();
  const count = page.getByLabel("Ile scen?");
  await count.fill("2");
  await count.press("Tab");
  await page.getByLabel("Temat filmiku").fill("historia szkoły");
  await page.getByRole("button", { name: "Poproś AI o scenariusz" }).click();
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();
  const scenes = page.getByRole("list", { name: "Sceny" }).getByRole("button");
  const steps = page.getByRole("navigation", { name: "Etapy" });
  const canvas = page.getByTestId("scene-player").locator("canvas");
  /** Druga scena ma zwykłe tło, więc na niej widać kolory motywu. */
  const openScene = () => scenes.nth(1).click();
  await openScene();
  await expect(canvas).toHaveAttribute("data-theme", "szalwia");
  await steps.getByRole("button", { name: "Pobranie" }).click();
  await theme(await openFold(page, "settings-look"), ownId).click();
  await steps.getByRole("button", { name: "Sceny" }).click();
  await openScene();
  await expect(canvas).toHaveAttribute("data-theme", ownId);
  await expect.poll(() => corner(canvas)).toEqual([255, 255, 255]);

  // Zmiana motywu w profilu: kremowe tło. Profil mówi, że zmiana obejmie ten filmik.
  await page.goto("/profil");
  await openFold(page, "own-themes-fold");
  await page.getByRole("button", { name: "Zmień motyw Barwy szkoły" }).click();
  const again = page.getByTestId("own-theme-editor");
  await expect(again).toContainText("Zmiana obejmie też 1 materiał w tym motywie.");
  await setColor(again, "Tło", "#FFF4D6");
  await again.getByRole("button", { name: "Zapisz motyw" }).click();
  await page.goto(videoUrl);
  await openScene();
  await expect.poll(() => corner(canvas)).toEqual([255, 244, 214]);

  // Usunięcie: profil uprzedza, a filmik dostaje motyw na start z profilu (tu domyślną „Szałwię”).
  await page.goto("/profil");
  await openFold(page, "own-themes-fold");
  await page.getByRole("button", { name: "Usuń motyw Barwy szkoły" }).click();
  await expect(page.getByTestId("own-themes").getByRole("alert")).toContainText("1 materiał w tym motywie dostanie motyw na start z profilu.");
  await page.getByRole("button", { name: "Tak, usuń" }).click();
  await expect(page.locator("[data-own-theme]")).toHaveCount(0);
  await page.goto(videoUrl);
  await openScene();
  await expect(canvas).toHaveAttribute("data-theme", "szalwia");
  await expect.poll(() => corner(canvas)).toEqual([247, 245, 239]);
  await steps.getByRole("button", { name: "Pobranie" }).click();
  await expect(theme(await openFold(page, "settings-look"), "szalwia").locator("input")).toBeChecked();
  expect(errors).toEqual([]);
});
