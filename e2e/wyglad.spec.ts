import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import JSZip from "jszip";
import { openFold } from "./fold";

/**
 * Style wyglądu, klikane jak przez nauczyciela: motyw prezentacji i filmiku oraz styl wydruku klasówki.
 * Domyślny wygląd ustawia się w profilu, inny przy konkretnym materiale. Na końcu każdy test
 * zagląda do pobranego pliku, bo wygląd ma być w pliku, a nie tylko na ekranie.
 */
const theme = (scope: Page | Locator, id: string) => scope.locator(`[data-theme-option="${id}"]`);
const style = (scope: Page | Locator, id: string) => scope.locator(`[data-style-option="${id}"]`);
const background = (el: Locator) => el.evaluate((node) => getComputedStyle(node).backgroundColor);

/** Profil zapisuje się sam po każdej zmianie; test sprawdza tylko, że nic nie czeka na poprawkę. */
async function profileSaved(page: Page) {
  await expect(page.getByTestId("profile-saved")).toContainText("Zmiany zapisują się same");
}

test("motyw prezentacji: domyślny z profilu, inny przy prezentacji i ten sam w pliku PPTX", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Profil: nowe materiały mają być w motywie „Noc”.
  await page.goto("/profil");
  const looks = await openFold(page, "looks");
  await expect(theme(looks, "szalwia").locator("input")).toBeChecked();
  await theme(looks, "noc").click();
  await expect(looks.getByTestId("theme-hint")).toContainText("Noc.");
  await profileSaved(page);

  await page.goto("/prezentacje");
  await page.getByRole("button", { name: "+ Nowa prezentacja" }).click();
  await page.waitForURL(/\/prezentacje\/.+/);
  await page.getByLabel("Tytuł prezentacji").fill("Fotosynteza");
  await page.getByLabel("Temat lekcji").fill("fotosynteza");
  await page.getByLabel("Ile slajdów z treścią?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o konspekt" }).click();
  await expect(page.getByTestId("outline-item")).toHaveCount(2);
  await page.getByRole("button", { name: "Zatwierdzam konspekt" }).click();

  // Nowa prezentacja bierze motyw z profilu.
  const cover = page.getByTestId("slide-preview").first();
  const firstSlide = page.getByTestId("slide-card").first().getByTestId("slide-preview").first();
  await expect(firstSlide).toBeVisible();
  await expect(theme(page, "noc").locator("input")).toBeChecked();
  await expect(cover).toHaveAttribute("data-theme", "noc");
  expect(await background(cover.locator("div").first())).toBe("rgb(14, 19, 26)");

  // Przy tej prezentacji nauczyciel wybiera „Kredki”: podgląd zmienia się od razu i zostaje po odświeżeniu.
  await theme(await openFold(page, "settings-look"), "kredki").click();
  await expect(firstSlide).toHaveAttribute("data-theme", "kredki");
  expect(await background(cover.locator("div").first())).toBe("rgb(15, 76, 92)");
  expect(await background(firstSlide.locator("div").first())).toBe("rgb(255, 248, 236)");
  await page.reload();
  await expect(theme(page, "kredki").locator("input")).toBeChecked();
  await expect(firstSlide).toHaveAttribute("data-theme", "kredki");

  // Plik PPTX jest w tym samym motywie: tło okładki, belka tytułu i krój pisma.
  await page.getByTestId("slide-card").first().getByRole("button", { name: /Akceptuj/ }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz PowerPoint (PPTX)" }).click();
  const zip = await JSZip.loadAsync(await readFile(await (await downloading).path()));
  const xml = async (folder: string) =>
    (
      await Promise.all(
        Object.keys(zip.files)
          .filter((name) => name.startsWith(`ppt/${folder}/`) && name.endsWith(".xml"))
          .map((name) => zip.files[name].async("string")),
      )
    ).join("\n");
  const slides = await xml("slides");
  expect(slides).toContain("0F4C5C"); // tło okładki
  expect(slides).toContain('typeface="Trebuchet MS"');
  // Belka pod tytułem należy do wzorca slajdu, a biblioteka zapisuje wzorzec jako układ.
  const frame = (await xml("slideMasters")) + (await xml("slideLayouts"));
  expect(frame).toContain("C2410C");
  expect(slides + frame).not.toContain("2F5D50"); // zieleń motywu domyślnego

  // Wybór przy prezentacji nie zmienił profilu.
  await page.goto("/profil");
  await expect(theme(page.getByTestId("looks"), "noc").locator("input")).toBeChecked();
  expect(errors).toEqual([]);
});

/** Kolor piksela w lewym górnym rogu płótna sceny: tam jest samo tło. */
const corner = (canvas: Locator) =>
  canvas.evaluate((node) => Array.from((node as HTMLCanvasElement).getContext("2d")!.getImageData(6, 6, 1, 1).data.slice(0, 3)));

test("motyw filmiku: sceny i zapisany plik MP4 są w kolorach motywu", async ({ page }) => {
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
  await expect(page.getByTestId("storyboard-item")).toHaveCount(2);
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();

  // Druga scena ma zwykłe tło (pierwsza to plansza tytułowa w kolorze okładki).
  const cards = page.getByTestId("scene-card");
  const canvas = cards.nth(1).locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-theme", "szalwia");
  expect(await corner(canvas)).toEqual([247, 245, 239]);

  await theme(await openFold(page, "settings-look"), "tablica").click();
  await expect(canvas).toHaveAttribute("data-theme", "tablica");
  await expect.poll(() => corner(canvas)).toEqual([30, 58, 50]);
  expect(await corner(cards.nth(0).locator("canvas"))).toEqual([23, 48, 41]);
  await page.reload();
  await expect(theme(page, "tablica").locator("input")).toBeChecked();
  await expect.poll(() => corner(canvas)).toEqual([30, 58, 50]);

  for (let i = 0; i < 2; i++) await cards.nth(i).getByRole("button", { name: /Akceptuj/ }).click();
  await expect(page.getByTestId("export-panel")).toContainText("motyw „Tablica”");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Zapisz filmik (MP4)" }).click();
  const bytes = await readFile(await (await downloading).path());
  await expect(page.getByTestId("export-done")).toBeVisible();

  // Odtwarzamy zapisany plik w przeglądarce i patrzymy na tło ostatniej sceny (kompresja zmienia kolor najwyżej o kilka stopni).
  const pixel = await page.evaluate(async (b64) => {
    const data = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    const video = document.createElement("video");
    video.muted = true;
    video.src = URL.createObjectURL(new Blob([data], { type: "video/mp4" }));
    await new Promise<void>((done, fail) => {
      video.onloadeddata = () => done();
      video.onerror = () => fail(new Error("Przeglądarka nie odtworzyła zapisanego pliku."));
    });
    video.currentTime = video.duration - 0.5;
    await new Promise<void>((done) => {
      video.onseeked = () => done();
    });
    const c = document.createElement("canvas");
    c.width = 1280;
    c.height = 720;
    const g = c.getContext("2d")!;
    g.drawImage(video, 0, 0);
    return Array.from(g.getImageData(6, 6, 1, 1).data.slice(0, 3));
  }, bytes.toString("base64"));
  [30, 58, 50].forEach((v, i) => expect(Math.abs(pixel[i] - v)).toBeLessThanOrEqual(6));
  expect(errors).toEqual([]);
});

test("styl wydruku klasówki: wybór przy klasówce, domyślny z profilu i plik PDF", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  async function newExam(title: string) {
    await page.goto("/klasowki");
    await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
    await page.waitForURL(/\/klasowki\/.+/);
    await page.getByLabel("Tytuł klasówki").fill(title);
    await page.getByRole("button", { name: "+ Dodaj własne zadanie" }).click();
    await page.getByLabel("Typ zadania").selectOption("obliczeniowe");
    await page.getByLabel("Treść zadania").fill("Rozwiąż równanie: 2x + 3 = 11.");
    await page.getByLabel("Odpowiedź / klucz").fill("x = 4");
    await page.getByRole("button", { name: "Dodaj do klasówki" }).click();
    return page.url();
  }
  /** Pobiera arkusz ucznia jako PDF i zwraca jego wielkość w bajtach. */
  async function pdfSize() {
    const downloading = page.waitForEvent("download");
    await page.getByTestId("export-panel").getByRole("button", { name: "Arkusz dla ucznia (PDF)" }).click();
    const bytes = await readFile(await (await downloading).path());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    return bytes.length;
  }

  const first = await newExam("Równania w kratkę");
  const picker = page.getByTestId("sheet-style-picker");
  await expect(style(picker, "klasyczny").locator("input")).toBeChecked();
  const classicSize = await pdfSize();

  // „W kratkę” rysuje w pliku kilkadziesiąt linii kratki, więc plik jest wyraźnie inny niż klasyczny.
  // Styl wydruku jest pod „Więcej opcji”, bo zmienia się go rzadko.
  await openFold(page, "exam-options");
  await style(picker, "kratka").click();
  await expect(style(picker, "kratka").locator("input")).toBeChecked();
  expect(await pdfSize()).not.toBe(classicSize);
  await page.reload();
  await expect(style(picker, "kratka").locator("input")).toBeChecked();

  // Profil: nowe klasówki mają być „Z ramkami”. Wcześniejsza klasówka zostaje przy swoim wyborze.
  await page.goto("/profil");
  await style(await openFold(page, "looks"), "ramki").click();
  await profileSaved(page);
  await newExam("Równania w ramkach");
  await expect(style(picker, "ramki").locator("input")).toBeChecked();
  await page.goto(first);
  await expect(style(picker, "kratka").locator("input")).toBeChecked();
  expect(errors).toEqual([]);
});
