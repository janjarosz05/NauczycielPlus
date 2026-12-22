import { expect, test } from "@playwright/test";
import { fillKey } from "./zadanie";

/** Praca nad zadaniami, klikana jak przez nauczyciela: klucz, który nie gubi się po drodze, i decyzje, które można cofnąć. */
test("klucz idzie za zaznaczoną odpowiedzią, a usunięte zadanie można przywrócić", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);

  await page.getByRole("button", { name: "+ Dodaj własne zadanie" }).click();
  await page.getByLabel("Typ zadania").selectOption("zamkniete");
  await page.getByLabel("Treść zadania").fill("Kto uchwalał podatki w Rzeczypospolitej?");
  // Pole B zostaje puste: na kartce „sejm” ma literę B, a nie C.
  for (const [letter, text] of [["A", "król"], ["C", "sejm"], ["D", "hetman"]]) await page.getByLabel(`Odpowiedź ${letter}`).fill(text);
  await fillKey(page, "zamkniete", "C");
  await expect(page.getByText("na kartce będzie ona miała literę B")).toBeVisible();
  await page.getByLabel("Punkty").fill("1,5");
  await page.getByRole("button", { name: "Dodaj do klasówki" }).click();

  const item = page.getByTestId("exam-item");
  await expect(item).toContainText("Klucz: B. sejm");
  await expect(item).toContainText("1,5 pkt");
  await expect(page.getByTestId("exam-summary")).toHaveText("Zadania: 1 · Razem: 1,5 pkt");

  await item.getByRole("button", { name: "Usuń" }).click();
  await expect(item).toHaveCount(0);
  await page.getByText("Usunięte własne zadania (1)").click();
  await page.getByRole("button", { name: /^Przywróć: Kto uchwalał/ }).click();
  await expect(item).toContainText("Klucz: B. sejm");
  expect(errors).toEqual([]);
});

test("propozycję można odrzucić bez proszenia o następną, a poprawiona zostaje „poprawiona” po powrocie", async ({ page }) => {
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await expect(page.getByText("Wpisz temat albo wklej tekst lekcji")).toBeVisible();
  await page.getByLabel("Temat", { exact: true }).fill("unia lubelska");
  await page.getByLabel("Ile propozycji?").fill("3");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  const inbox = page.getByTestId("inbox-card");
  await expect(inbox).toHaveCount(3);

  await inbox.first().getByRole("button", { name: "✗ Odrzuć" }).click();
  await inbox.first().getByLabel("Powód odrzucenia").fill("za ogólne");
  await inbox.first().getByRole("button", { name: "Tylko odrzuć" }).click();
  await expect(inbox).toHaveCount(2);
  await expect(page.getByText("AI przygotowuje zamiennik…")).toHaveCount(0);
  await expect(page.getByText("Odrzucone propozycje (1)")).toBeVisible();

  await inbox.first().getByRole("button", { name: "✎ Edytuj" }).click();
  await inbox.first().getByLabel("Treść zadania").fill("Moja wersja zadania.");
  await inbox.first().getByRole("button", { name: "Zapisz moją wersję" }).click();
  const item = page.getByTestId("exam-item");
  await item.getByRole("button", { name: "Wyjmij z klasówki" }).click();
  await inbox.filter({ hasText: "Moja wersja zadania." }).getByRole("button", { name: /Akceptuj/ }).click();
  await expect(item).toContainText("poprawione przez Ciebie");
});

test("klasówka z samego tekstu lekcji: temat nie jest wymagany", async ({ page }) => {
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByTestId("exam-material").locator(":scope > summary").click();
  await page.getByLabel("Tekst lekcji", { exact: true }).fill(
    "W 1569 r. na sejmie w Lublinie Korona Królestwa Polskiego i Wielkie Księstwo Litewskie zawarły unię realną. Powstało jedno państwo, nazywane Rzecząpospolitą Obojga Narodów.",
  );
  await page.getByRole("button", { name: "Poproś AI o zadania z tekstu lekcji" }).click();
  await expect(page.getByTestId("inbox-card").first()).toBeVisible();
});
