import { expect, test } from "@playwright/test";
import { chooseOption } from "./lista";
import { addOwnTask, fillKey, newExam, openOwnTaskForm, openTask } from "./zadanie";

/** Praca nad zadaniami, klikana jak przez nauczyciela: klucz, który nie gubi się po drodze, i decyzje, które można cofnąć. */
test("klucz idzie za zaznaczoną odpowiedzią, a zdjęte zadanie można przywrócić", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newExam(page);

  await openOwnTaskForm(page);
  await chooseOption(page, "Typ zadania", "Zamknięte (ABCD)");
  await page.getByLabel("Treść zadania").fill("Kto uchwalał podatki w Rzeczypospolitej?");
  // Pole B zostaje puste: na kartce „sejm” ma literę B, a nie C.
  for (const [letter, text] of [["A", "król"], ["C", "sejm"], ["D", "hetman"]]) await page.getByLabel(`Odpowiedź ${letter}`).fill(text);
  await fillKey(page, "zamkniete", "C");
  await expect(page.getByText("na kartce będzie ona miała literę B")).toBeVisible();
  await page.getByLabel("Punkty").fill("1,5");
  await page.getByRole("button", { name: "Dodaj do klasówki" }).click();

  const item = page.getByTestId("exam-item");
  await expect(item).toContainText("B. sejm ✓ klucz");
  await expect(item).toContainText("1,5 pkt");
  await expect(page.getByTestId("exam-summary")).toHaveText("Zadania: 1 · Razem: 1,5 pkt");

  // To samo widać na kartce, bez klucza.
  await expect(page.getByTestId("sheet")).toContainText("B. sejm");
  await expect(page.getByTestId("sheet")).not.toContainText("klucz");

  await openTask(page);
  await item.getByRole("button", { name: "Zdejmij z kartki" }).click();
  await expect(item).toHaveCount(0);
  // Od razu po kliknięciu jest „Cofnij”, a później zadanie czeka na liście.
  await expect(page.getByRole("button", { name: "Cofnij" })).toBeFocused();
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(item).toContainText("B. sejm ✓ klucz");
  await openTask(page);
  await item.getByRole("button", { name: "Zdejmij z kartki" }).click();
  await page.getByText("Zdjęte własne zadania (1)").click();
  await page.getByRole("button", { name: /^Przywróć: Kto uchwalał/ }).click();
  await expect(item).toContainText("B. sejm ✓ klucz");
  expect(errors).toEqual([]);
});

test("propozycję można odrzucić bez proszenia o następną, a poprawiona zostaje „poprawiona” po powrocie", async ({ page }) => {
  await newExam(page);
  await expect(page.getByText("Wpisz temat albo wklej tekst lekcji")).toBeVisible();
  await page.getByRole("textbox", { name: "Temat", exact: true }).fill("unia lubelska");
  await page.getByLabel("Ile propozycji?").fill("3");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  const inbox = page.getByTestId("inbox-card");
  await expect(inbox).toHaveCount(3);

  await inbox.first().getByRole("button", { name: "✗ Odrzuć" }).click();
  await inbox.first().getByLabel("Powód odrzucenia").fill("za ogólne");
  await inbox.first().getByRole("button", { name: "Tylko odrzuć" }).click();
  await expect(inbox).toHaveCount(2);
  await expect(page.getByTestId("replacement-waiting")).toHaveCount(0);
  await expect(page.getByText("Odrzucone propozycje (1)")).toBeVisible();

  await inbox.first().getByRole("button", { name: "✎ Popraw" }).click();
  await inbox.first().getByLabel("Treść zadania").fill("Moja wersja zadania.");
  await inbox.first().getByRole("button", { name: "Zapisz moją wersję" }).click();
  const item = page.getByTestId("exam-item");
  await openTask(page);
  await item.getByRole("button", { name: "Zdejmij z kartki", exact: true }).click();
  // Zdjęta propozycja wraca do czekających, z moją treścią. Otwarta jest jedna naraz, więc ją wybieram.
  const back = inbox.filter({ hasText: "Moja wersja zadania." });
  if ((await back.getByRole("button", { name: /Akceptuj/ }).count()) === 0) await back.click();
  await back.getByRole("button", { name: /Akceptuj/ }).click();
  await expect(item).toContainText("poprawione przez Ciebie");
});

test("klasówka z samego tekstu lekcji: temat nie jest wymagany", async ({ page }) => {
  await newExam(page);
  await page.getByTestId("exam-material").locator(":scope > summary").click();
  await page.getByLabel("Tekst lekcji", { exact: true }).fill(
    "W 1569 r. na sejmie w Lublinie Korona Królestwa Polskiego i Wielkie Księstwo Litewskie zawarły unię realną. Powstało jedno państwo, nazywane Rzecząpospolitą Obojga Narodów.",
  );
  await page.getByRole("button", { name: "Poproś AI o zadania z tekstu lekcji" }).click();
  await expect(page.getByTestId("inbox-card").first()).toBeVisible();
});

test("kartka i panel to jedno: kliknięcie na kartce otwiera zadanie, a kolejność zmienia się na obu", async ({ page }) => {
  await newExam(page);
  for (const content of ["Pytanie pierwsze?", "Pytanie drugie?"]) await addOwnTask(page, { type: "otwarte", content });
  const items = page.getByTestId("exam-item");
  const sheet = page.getByTestId("sheet");
  await expect(items).toHaveCount(2);

  await sheet.getByRole("button", { name: "Otwórz zadanie 2" }).click();
  await expect(items.nth(1).locator(".item-head")).toHaveAttribute("aria-expanded", "true");
  await sheet.getByRole("button", { name: "Wyżej na kartce" }).click();
  await expect(items.nth(0)).toContainText("Pytanie drugie?");
  await expect(sheet).toContainText(/Zadanie 1\.[^]*Pytanie drugie\?[^]*Zadanie 2\.[^]*Pytanie pierwsze\?/);

  await sheet.getByRole("button", { name: "Popraw na kartce" }).click();
  await items.nth(0).getByLabel("Treść zadania").fill("Pytanie po poprawce?");
  await items.nth(0).getByRole("button", { name: "Zapisz", exact: true }).click();
  await expect(sheet).toContainText("Pytanie po poprawce?");

  await sheet.getByRole("button", { name: "Zdejmij z kartki" }).click();
  await expect(items).toHaveCount(1);
  await expect(page.getByText("Zdjęte własne zadania (1)")).toBeVisible();
});

test("propozycja kładzie się na kartkę dopiero po akceptacji, a fokus idzie do następnej", async ({ page }) => {
  await newExam(page);
  await page.getByRole("textbox", { name: "Temat", exact: true }).fill("unia lubelska");
  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  await expect(page.getByTestId("inbox-card")).toHaveCount(2);
  const sheet = page.getByTestId("sheet");
  await expect(page.getByTestId("sheet-proposal")).toContainText("Tak będzie wyglądać po akceptacji");
  await expect(sheet.getByRole("button", { name: /^Otwórz zadanie/ })).toHaveCount(0);

  await page.getByRole("button", { name: /Akceptuj/ }).press("Enter");
  await expect(sheet.getByRole("button", { name: /^Otwórz zadanie/ })).toHaveCount(1);
  await expect(page.getByTestId("inbox-card").locator("header")).toBeFocused();
  await page.getByRole("button", { name: /Akceptuj/ }).press("Enter");
  await expect(page.getByTestId("inbox-empty")).toBeFocused();
  await page.getByRole("button", { name: "Dalej: wydruk →" }).press("Enter");
  await expect(page.locator(".bench-scroll")).toBeFocused();
  await expect(page).toHaveTitle("Klasówka: Unia lubelska · PoGodzinach");
  await expect(page.getByTestId("export-panel")).toContainText("W pliku: 2 zadania");
});
