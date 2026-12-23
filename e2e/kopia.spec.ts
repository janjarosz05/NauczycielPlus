import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

/** Dane żyją tylko w przeglądarce, więc kopia musi przetrwać wyczyszczenie danych i wrócić po decyzji nauczyciela. */
test("kopia zapasowa: zapis do pliku, utrata danych i wczytanie", async ({ page }, testInfo) => {
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByLabel("Tytuł klasówki").fill("Ułamki – sprawdzian");

  await page.goto("/profil");
  const panel = page.getByTestId("backup-panel");
  const status = panel.getByTestId("backup-status");
  await expect(status).toContainText("W tej przeglądarce: 1 klasówka.");
  await expect(status).toContainText("Nie zapisano jeszcze żadnej kopii.");

  const downloading = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Zapisz kopię do pliku" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^pogodzinach-kopia-\d{4}-\d{2}-\d{2}\.json$/);
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);
  expect(JSON.parse(await readFile(file, "utf8")).format).toBe("nauczyciel-plus-kopia");
  await expect(status).toContainText("Ostatnia kopia:");

  // Ktoś czyści dane przeglądarki.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(status).toContainText("W tej przeglądarce nie ma jeszcze klasówek, prezentacji ani filmików.");

  // Wczytanie najpierw pokazuje plan. Bez decyzji nic się nie zmienia.
  await panel.getByLabel("Plik kopii").setInputFiles(file);
  const plan = panel.getByTestId("import-plan");
  await expect(plan).toContainText("1 klasówka");
  await expect(plan).toContainText("Nowe: 1 klasówka");
  await expect(status).toContainText("nie ma jeszcze klasówek");
  await plan.getByRole("button", { name: "Dołącz do moich danych" }).click();
  await expect(panel).toContainText("Dołączono kopię z pliku");
  await expect(status).toContainText("W tej przeglądarce: 1 klasówka.");

  await page.goto("/klasowki");
  await expect(page.getByText("Ułamki – sprawdzian")).toBeVisible();
});

test("kopia zapasowa: zły plik daje jasny komunikat", async ({ page }) => {
  await page.goto("/profil");
  await page.getByLabel("Plik kopii").setInputFiles({
    name: "notatki.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"a":1}'),
  });
  await expect(page.getByTestId("backup-panel").getByRole("alert")).toHaveText("To nie jest plik kopii PoGodzinach.");
});

test("przypomnienie o kopii na stronie startowej: zapis do pliku albo „za tydzień”", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("np.ui.welcomed", "true"));
  await page.goto("/");
  // Bez materiałów nie ma czego chronić.
  await expect(page.getByRole("form", { name: "Nowy materiał" })).toBeVisible();
  await expect(page.getByTestId("backup-reminder")).toHaveCount(0);

  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByLabel("Tytuł klasówki").fill("Unia lubelska");
  await page.goto("/");
  const reminder = page.getByTestId("backup-reminder");
  await expect(reminder).toContainText("1 materiał jest tylko w tej przeglądarce. Nie ma jeszcze żadnej kopii.");
  // Przeglądarka dostała prośbę o trwałe przechowywanie (raz).
  expect(await page.evaluate(() => localStorage.getItem("np.persistAsked"))).not.toBeNull();

  const downloading = page.waitForEvent("download");
  await reminder.getByRole("button", { name: "Zapisz kopię do pliku" }).click();
  expect((await downloading).suggestedFilename()).toMatch(/^pogodzinach-kopia-.+\.json$/);
  await expect(reminder).toHaveCount(0);

  // Tydzień później przypomnienie wraca; „Przypomnij za tydzień” je odkłada.
  await page.evaluate(() => localStorage.setItem("np.lastBackup", JSON.stringify(new Date(Date.now() - 8 * 86_400_000).toISOString())));
  await page.reload();
  await expect(reminder).toContainText("Ostatnia kopia: 8 dni temu.");
  await reminder.getByRole("button", { name: "Przypomnij za tydzień" }).click();
  await expect(reminder).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("form", { name: "Nowy materiał" })).toBeVisible();
  await expect(reminder).toHaveCount(0);
});

test("gdy przeglądarka nie zapisze zmian, nauczyciel to widzi, a zmiana zostaje na ekranie", async ({ page }) => {
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await expect(page.getByTestId("save-problem")).toHaveCount(0);
  // Udajemy pełną pamięć strony.
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("brak miejsca", "QuotaExceededError");
    };
  });
  await page.getByLabel("Tytuł klasówki").fill("Unia lubelska");
  await expect(page.getByTestId("save-problem")).toContainText("Przeglądarka nie zapisała ostatnich zmian.");
  await expect(page.getByLabel("Tytuł klasówki")).toHaveValue("Unia lubelska");
});
