import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import JSZip from "jszip";
import { openFold } from "./fold";
import { addOwnTask, goStep, newExam } from "./zadanie";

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
  const looks = page.getByTestId("looks");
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

  // Nowa prezentacja bierze motyw z profilu. W kroku pobrania na blacie leżą wszystkie slajdy, a obok jest wygląd.
  await page.getByTestId("slide-card").getByRole("button", { name: /Akceptuj/ }).click();
  const steps = page.getByRole("navigation", { name: "Etapy" });
  await steps.getByRole("button", { name: "Pobranie" }).click();
  const previews = page.getByTestId("deck-table").getByTestId("slide-preview");
  const cover = previews.nth(0);
  const firstSlide = previews.nth(1);
  await expect(firstSlide).toBeVisible();
  const look = await openFold(page, "settings-look");
  await expect(theme(look, "noc").locator("input")).toBeChecked();
  await expect(cover).toHaveAttribute("data-theme", "noc");
  expect(await background(cover.locator("div").first())).toBe("rgb(14, 19, 26)");

  // Przy tej prezentacji nauczyciel wybiera „Kredki”: podgląd zmienia się od razu i zostaje po odświeżeniu.
  await theme(look, "kredki").click();
  await expect(firstSlide).toHaveAttribute("data-theme", "kredki");
  expect(await background(cover.locator("div").first())).toBe("rgb(15, 76, 92)");
  expect(await background(firstSlide.locator("div").first())).toBe("rgb(255, 248, 236)");
  await page.reload();
  await steps.getByRole("button", { name: "Pobranie" }).click();
  await expect(theme(await openFold(page, "settings-look"), "kredki").locator("input")).toBeChecked();
  await expect(firstSlide).toHaveAttribute("data-theme", "kredki");

  // Plik PPTX jest w tym samym motywie: tło okładki, belka tytułu i krój pisma.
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
  const scenes = page.getByRole("list", { name: "Sceny" }).getByRole("button");
  const steps = page.getByRole("navigation", { name: "Etapy" });
  const canvas = page.getByTestId("scene-player").locator("canvas");
  await scenes.nth(1).click();
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-theme", "szalwia");
  expect(await corner(canvas)).toEqual([247, 245, 239]);

  await steps.getByRole("button", { name: "Pobranie" }).click();
  await theme(await openFold(page, "settings-look"), "tablica").click();
  await steps.getByRole("button", { name: "Sceny" }).click();
  await scenes.nth(1).click();
  await expect(canvas).toHaveAttribute("data-theme", "tablica");
  await expect.poll(() => corner(canvas)).toEqual([30, 58, 50]);
  await scenes.nth(0).click();
  await expect.poll(() => corner(canvas)).toEqual([23, 48, 41]);
  await page.reload();
  await steps.getByRole("button", { name: "Pobranie" }).click();
  await expect(theme(await openFold(page, "settings-look"), "tablica").locator("input")).toBeChecked();
  await steps.getByRole("button", { name: "Sceny" }).click();
  await scenes.nth(1).click();
  await expect.poll(() => corner(canvas)).toEqual([30, 58, 50]);

  const card = page.getByTestId("scene-card");
  await scenes.nth(0).click();
  for (let i = 0; i < 2; i++) {
    await expect(card).toContainText(`scena ${i + 1} z 2`);
    await card.getByRole("button", { name: /Akceptuj/ }).click();
  }
  await steps.getByRole("button", { name: "Pobranie" }).click();
  await expect(page.getByTestId("settings-look").locator(":scope > summary")).toContainText("Tablica");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz filmik (MP4)" }).click();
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

  /** Nowa klasówka z jednym zadaniem, otwarta w kroku „Wydruk” z widocznym wyborem stylu. */
  async function examToPrint(title: string) {
    await newExam(page);
    await page.getByLabel("Tytuł klasówki").fill(title);
    await addOwnTask(page, { type: "obliczeniowe", content: "Rozwiąż równanie: 2x + 3 = 11.", key: "x = 4" });
    await toPrint();
    return page.url();
  }
  async function toPrint() {
    await goStep(page, "Wydruk");
    await openFold(page, "exam-style");
  }
  /** Pobiera arkusz ucznia jako PDF i zwraca jego wielkość w bajtach. */
  async function pdfSize() {
    const downloading = page.waitForEvent("download");
    await page.getByTestId("export-panel").getByRole("button", { name: "Arkusz dla ucznia (PDF)" }).click();
    const bytes = await readFile(await (await downloading).path());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    return bytes.length;
  }

  const first = await examToPrint("Równania w kratkę");
  const picker = page.getByTestId("sheet-style-picker");
  await expect(style(picker, "klasyczny").locator("input")).toBeChecked();
  const classicSize = await pdfSize();

  // „W kratkę” rysuje w pliku kilkadziesiąt linii kratki, więc plik jest wyraźnie inny niż klasyczny.
  // Kartka obok pokazuje nowy styl od razu, zanim powstanie plik.
  await expect(page.getByTestId("sheet").locator(".sheet-grid")).toHaveCount(0);
  await style(picker, "kratka").click();
  await expect(style(picker, "kratka").locator("input")).toBeChecked();
  await expect(page.getByTestId("sheet").locator(".sheet-grid")).toHaveCount(1);
  expect(await pdfSize()).not.toBe(classicSize);
  await page.reload();
  await toPrint();
  await expect(style(picker, "kratka").locator("input")).toBeChecked();

  // Profil: nowe klasówki mają być „Z ramkami”. Wcześniejsza klasówka zostaje przy swoim wyborze.
  await page.goto("/profil");
  await style(page.getByTestId("looks"), "ramki").click();
  await profileSaved(page);
  await examToPrint("Równania w ramkach");
  await expect(style(picker, "ramki").locator("input")).toBeChecked();
  await page.goto(first);
  await toPrint();
  await expect(style(picker, "kratka").locator("input")).toBeChecked();
  expect(errors).toEqual([]);
});
