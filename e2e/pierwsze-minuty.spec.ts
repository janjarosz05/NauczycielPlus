import { expect, test } from "@playwright/test";
import { openFold } from "./fold";

/**
 * Pierwsze minuty z aplikacją, klikane jak przez nauczyciela, który widzi ją pierwszy raz:
 * trzy krótkie pytania na powitanie, kafelek „Nowa klasówka”, temat na samej górze,
 * widoczne czekanie na AI i propozycje od razu na ekranie, bez szukania ich niżej.
 */
const TASKS = [
  { type: "zamkniete", content: "Który ułamek jest największy?", options: ["1/2", "1/3", "1/4", "1/5"], answer: "A", points: 1, rationale: "Porównanie ułamków." },
  { type: "obliczeniowe", content: "Oblicz: 12 · 4 + 7.", answer: "55", points: 2, rationale: "Kolejność działań." },
];

test("powitanie: trzy pytania ustawiają profil, a nowa klasówka bierze z niego przedmiot i klasy", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  const welcome = page.getByTestId("welcome");
  await expect(welcome).toBeVisible();
  const ready = welcome.getByRole("button", { name: "Gotowe, zaczynamy" });
  // Bez przedmiotu nie ma czego zapisać: przycisk czeka.
  await expect(ready).toBeDisabled();
  await welcome.getByRole("textbox", { name: "Jak się do Ciebie zwracać?" }).fill("Pani Anna");
  await welcome.getByRole("textbox", { name: "Czego uczysz?" }).fill("matematyka");
  await welcome.getByRole("textbox", { name: "Których klas?" }).fill("klasy 4–6");
  await ready.click();
  await expect(welcome).toHaveCount(0);

  // Powitanie nie wraca po odświeżeniu, a odpowiedzi są w profilu.
  await page.reload();
  await expect(page.getByTestId("start-cards")).toBeVisible();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
  await page.goto("/profil");
  await expect(page.getByRole("textbox", { name: "Przedmiot" })).toHaveValue("matematyka");

  // Kafelek od razu tworzy klasówkę; przedmiot i klasy są już wpisane (schowane pod „Więcej ustawień”).
  await page.goto("/");
  await page.getByTestId("start-cards").getByRole("button", { name: /Nowa klasówka/ }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  const more = page.getByTestId("exam-more");
  await expect(more).not.toHaveAttribute("open", "");
  await expect(more.locator("summary")).toContainText("matematyka");
  await expect(more.locator("summary")).toContainText("klasy 4–6");
  await expect(page.getByLabel("Temat", { exact: true })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Poproś AI o propozycje" })).toBeInViewport();
  expect(errors).toEqual([]);
});

test("powitanie można pominąć i nie wraca", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("welcome").getByRole("button", { name: "Pomiń, ustawię później" }).click();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("start-cards")).toBeVisible();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
});

test("klasówka: tytuł z tematu, widoczne czekanie na AI i propozycje od razu na ekranie telefonu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  let release!: () => void;
  const released = new Promise<void>((done) => (release = done));
  await page.route("**/api/ai", async (route) => {
    const { op } = JSON.parse(route.request().postData() ?? "{}") as { op: string };
    if (op === "status") {
      return route.fulfill({ json: { ok: true, result: { ready: true, codeOk: true, model: "test-model", missing: [] } } });
    }
    await released;
    return route.fulfill({ json: { ok: true, result: TASKS } });
  });
  await page.goto("/profil");
  await page.evaluate(() => {
    localStorage.setItem("np.aiCode", JSON.stringify("kreda-2026"));
    localStorage.setItem("np.ui.welcomed", "true");
  });

  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await expect(page.getByTestId("inbox-empty")).toContainText("Tu pojawią się propozycje AI.");

  await page.getByLabel("Temat", { exact: true }).fill("ułamki zwykłe");
  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();

  // Czekanie widać: co AI robi, ile sekund minęło, i zarys kart w miejscu, gdzie się pojawią.
  const waiting = page.getByTestId("ai-waiting");
  await expect(waiting).toContainText("AI układa 2 propozycje…");
  await expect(waiting).toBeInViewport();
  await expect(page.getByRole("button", { name: "AI przygotowuje propozycje…" })).toBeDisabled();
  await expect(page.getByTestId("inbox-empty")).toHaveCount(0);

  release();
  await expect(page.getByTestId("inbox-summary")).toHaveText("Czeka na Twoją decyzję: 2");
  await expect(waiting).toHaveCount(0);
  // Wzrok i fokus klawiatury trafiają na propozycje, a tytuł klasówki wziął się z tematu.
  await expect(page.locator("#proposals-heading")).toBeFocused();
  await expect(page.getByText("Który ułamek jest największy?")).toBeInViewport();
  await expect(page.getByLabel("Tytuł klasówki")).toHaveValue("Ułamki zwykłe");
  await expect(page.getByRole("button", { name: "Poproś o kolejne propozycje" })).toBeVisible();
});

test("filmiki są schowane, dopóki nauczyciel ich nie włączy albo nie ma już filmiku", async ({ page }) => {
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Główne menu" });
  const cards = page.getByTestId("start-cards");
  await expect(cards.getByRole("button")).toHaveCount(2);
  await expect(cards.getByRole("button", { name: /Nowy filmik/ })).toHaveCount(0);
  await expect(menu.getByRole("link", { name: "Prezentacje" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Filmiki" })).toHaveCount(0);
  await page.getByRole("button", { name: "Utwórz" }).click();
  await expect(page.getByRole("button", { name: /Prezentacja/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Filmik/ })).toHaveCount(0);

  // Włączenie w profilu: filmiki wracają do menu i na start.
  await page.goto("/profil");
  const fold = await openFold(page, "profile-videos");
  await expect(fold.locator("summary")).toContainText("ukryte");
  await fold.getByRole("checkbox", { name: "Pokazuj filmiki w menu i na stronie startowej" }).check();
  await expect(fold.locator("summary")).toContainText("włączone");
  await page.goto("/");
  await expect(cards.getByRole("button")).toHaveCount(3);
  await expect(menu.getByRole("link", { name: "Filmiki" })).toBeVisible();

  // Wyłączenie przy istniejącym filmiku nie chowa go: praca nie znika z menu.
  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  await page.goto("/profil");
  const again = await openFold(page, "profile-videos");
  await expect(again.locator("summary")).toContainText("widoczne, bo masz już filmik");
  await expect(again.getByRole("checkbox")).toBeDisabled();
  await page.goto("/");
  await expect(menu.getByRole("link", { name: "Filmiki" })).toBeVisible();
});
