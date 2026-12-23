import { expect, test, type Page } from "@playwright/test";
import { openFold } from "./fold";
import { goStep, newExam, openOwnTaskForm } from "./zadanie";

/**
 * Listy, pola i przyciski wyboru rysuje aplikacja, a nie system. Skoro nie ma systemowych, te testy
 * pilnują tego, co system dawał za darmo: obsługi z klawiatury, nazw i widocznego stanu.
 */
async function toDesk(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Pomiń, ustawię później" }).click();
}

test("lista rozwijana: strzałki, pierwsza litera, Enter wybiera, Esc zamyka bez zmiany", async ({ page }) => {
  await toDesk(page);
  const kind = page.getByRole("combobox", { name: "Rodzaj materiału" });
  const list = page.getByRole("listbox");
  await expect(kind).toHaveText("klasówkę");
  await kind.focus();

  // Klawiatura: strzałka otwiera, druga wskazuje niżej, Enter wybiera, a fokus zostaje na słowie.
  await kind.press("ArrowDown");
  await expect(list).toBeVisible();
  await expect(page.getByRole("option", { name: "klasówkę" })).toHaveAttribute("aria-selected", "true");
  await kind.press("ArrowDown");
  await kind.press("Enter");
  await expect(list).toHaveCount(0);
  await expect(kind).toHaveText("prezentację");
  await expect(kind).toBeFocused();

  // Pierwsza litera znajduje pozycję, a Esc zostawia poprzedni wybór.
  await kind.press("k");
  await expect(list).toBeVisible();
  await kind.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(kind).toHaveText("prezentację");

  // Tab wybiera wskazaną pozycję i idzie dalej, jak w liście systemowej.
  await kind.press("k");
  await kind.press("Tab");
  await expect(kind).toHaveText("klasówkę");
  await expect(kind).not.toBeFocused();

  // Mysz: kliknięcie obok zamyka listę bez zmiany.
  await kind.click();
  await expect(list).toBeVisible();
  await page.mouse.click(5, 400);
  await expect(list).toHaveCount(0);
  await expect(kind).toHaveText("klasówkę");
});

test("liczba z − i +, własny komunikat przy pustej treści i litera zamiast kółka", async ({ page }) => {
  await newExam(page);

  const count = page.getByLabel("Ile propozycji?");
  const before = Number(await count.inputValue());
  const stepper = page.locator(".stepper", { has: count });
  await stepper.getByText("+", { exact: true }).click();
  await expect(count).toHaveValue(String(before + 1));
  await count.press("ArrowDown");
  await count.press("ArrowDown");
  await expect(count).toHaveValue(String(before - 1));

  await openOwnTaskForm(page);
  // Pusta treść: komunikat pod polem po polsku i fokus w polu, bez dymka przeglądarki.
  await page.getByRole("button", { name: "Dodaj do klasówki" }).click();
  const content = page.getByLabel("Treść zadania");
  await expect(content).toBeFocused();
  await expect(content).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Wpisz treść zadania, bez niej nie ma czego zapisać.")).toBeVisible();
  await content.fill("Kto był pierwszym królem elekcyjnym?");
  await expect(page.getByText("Wpisz treść zadania, bez niej nie ma czego zapisać.")).toHaveCount(0);

  await page.getByRole("combobox", { name: "Typ zadania" }).click();
  await page.getByRole("option", { name: "Zamknięte (ABCD)" }).click();
  await page.getByLabel("Odpowiedź A").fill("Henryk Walezy");
  await page.getByLabel("Odpowiedź B").fill("Stefan Batory");
  // Kliknięcie w samą literę zaznacza poprawną odpowiedź.
  await page.locator(".letter", { hasText: "A" }).click();
  await expect(page.getByRole("radio", { name: "Poprawna: A" })).toBeChecked();
  await page.getByRole("button", { name: "Dodaj do klasówki" }).click();
  await expect(page.getByTestId("exam-item")).toContainText("A. Henryk Walezy ✓ klucz");
  await goStep(page, "Wydruk");
});

test("wybór koloru: gotowe kolory, suwaki z klawiatury i powrót fokusu", async ({ page }) => {
  await page.goto("/profil");
  await openFold(page, "own-themes-fold");
  await page.getByRole("button", { name: "+ Ułóż własny motyw" }).click();
  const editor = page.getByTestId("own-theme-editor");
  const well = editor.getByRole("button", { name: "Kolor przewodni, wybierz kolor" });
  const code = editor.getByLabel("Kolor przewodni, kod koloru");

  await well.click();
  const panel = page.getByRole("dialog", { name: "Kolor: Kolor przewodni" });
  const ready = panel.getByRole("group", { name: "Gotowe kolory" }).getByRole("button").first();
  const hex = (await ready.getAttribute("aria-label"))!.replace("Kolor ", "");
  await ready.click();
  await expect(code).toHaveValue(hex);
  await expect(ready).toHaveAttribute("aria-pressed", "true");

  await panel.getByLabel("Jasność").focus();
  await page.keyboard.press("Home");
  await expect(code).toHaveValue("#000000");
  await panel.getByRole("button", { name: "Gotowe" }).click();
  await expect(panel).toHaveCount(0);
  await expect(well).toBeFocused();
});

test("żadna strona nie pokazuje systemowej listy, wyboru koloru ani systemowego dymka", async ({ page }) => {
  await toDesk(page);
  for (const path of ["/", "/profil", "/klasowki", "/prezentacje", "/filmiki"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expect(page.locator('select, input[type="color"], input[type="number"], [required], body [title]')).toHaveCount(0);
  }
});
