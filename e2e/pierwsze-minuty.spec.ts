import { expect, test } from "@playwright/test";
import { openFold } from "./fold";
import { goStep, newExam } from "./zadanie";

/**
 * Pierwsze minuty z aplikacją, klikane jak przez nauczyciela, który widzi ją pierwszy raz:
 * trzy krótkie pytania na powitanie, jedno zdanie do uzupełnienia, temat na samej górze,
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
  await expect(page.getByRole("form", { name: "Nowy materiał" })).toBeVisible();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
  await page.goto("/profil");
  await expect(page.getByRole("textbox", { name: "Przedmiot" })).toHaveValue("matematyka");

  // Zdanie ma już klasy z profilu. Bez tematu „Zaczynamy” czeka, a po wpisaniu tworzy klasówkę i ją otwiera.
  await page.goto("/");
  const form = page.getByRole("form", { name: "Nowy materiał" });
  await expect(form.getByRole("textbox", { name: "Klasa" })).toHaveValue("klasy 4–6");
  const go = form.getByRole("button", { name: "Zaczynamy" });
  await expect(go).toBeDisabled();
  await form.getByRole("textbox", { name: "Temat" }).fill("ułamki zwykłe");
  await go.click();
  await page.waitForURL(/\/klasowki\/.+/);
  // „Zaczynamy” od razu prosi AI: pierwsza propozycja czeka na decyzję bez kolejnego klikania.
  await expect(page.getByTestId("inbox-card").first()).toContainText("Twój ruch");
  await goStep(page, "Temat");
  await expect(page.getByRole("textbox", { name: "Temat", exact: true })).toHaveValue("ułamki zwykłe");
  // Przedmiot i klasy wzięły się z profilu.
  const exams = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("np.exams") ?? "{}")));
  expect(exams).toEqual([expect.objectContaining({ subject: "matematyka", level: "klasy 4–6", topic: "ułamki zwykłe" })]);
  expect(errors).toEqual([]);
});

test("powitanie można pominąć i nie wraca", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("welcome").getByRole("button", { name: "Pomiń, ustawię później" }).click();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("form", { name: "Nowy materiał" })).toBeVisible();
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

  await newExam(page);
  await page.getByRole("textbox", { name: "Temat", exact: true }).fill("ułamki zwykłe");
  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();

  // Czekanie widać: co AI robi, ile sekund minęło, i zarys kart w miejscu, gdzie się pojawią.
  const waiting = page.getByTestId("ai-waiting");
  await expect(waiting).toContainText("AI układa 2 propozycje…");
  await expect(waiting).toBeInViewport();
  await expect(page.getByTestId("inbox-empty")).toHaveCount(0);

  release();
  await expect(page.getByTestId("inbox-summary")).toHaveText("Czeka na Twoją decyzję: 2");
  await expect(waiting).toHaveCount(0);
  // Wzrok i fokus klawiatury trafiają na propozycje, a tytuł klasówki wziął się z tematu.
  await expect(page.locator("#proposals-heading")).toBeFocused();
  await expect(page.getByTestId("inbox-card").first().getByText("Który ułamek jest największy?")).toBeInViewport();
  await expect(page.getByLabel("Tytuł klasówki")).toHaveValue("Ułamki zwykłe");
  // Na telefonie kartkę pokazuje stały przycisk na dole, a drugie kliknięcie wraca do pracy.
  await page.getByRole("button", { name: "Zobacz kartkę" }).click();
  await expect(page.getByTestId("sheet-proposal")).toBeInViewport();
  await page.getByRole("button", { name: "← Wróć do pracy" }).click();
  await expect(page.getByTestId("inbox-card").first()).toBeInViewport();
});

test("filmiki są schowane, dopóki nauczyciel ich nie włączy albo nie ma już filmiku", async ({ page }) => {
  // Zdanie na biurku pojawia się po powitaniu, więc je pomijamy.
  await page.goto("/");
  await page.getByRole("button", { name: "Pomiń, ustawię później" }).click();
  const menu = page.getByRole("navigation", { name: "Główne menu" });
  /** Otwiera listę w zdaniu, sprawdza nazwy i zamyka ją bez zmiany. */
  const expectKinds = async (names: string[]) => {
    const kind = page.getByRole("combobox", { name: "Rodzaj materiału" });
    await kind.click();
    await expect(page.getByRole("option").locator(".option-label")).toHaveText(names);
    await kind.press("Escape");
  };
  await expectKinds(["klasówkę", "prezentację"]);
  await expect(menu.getByRole("link", { name: "Prezentacje" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Filmiki" })).toHaveCount(0);

  // Włączenie w profilu: filmiki wracają do menu i na start.
  await page.goto("/profil");
  const fold = await openFold(page, "profile-videos");
  await expect(fold.locator("summary")).toContainText("ukryte");
  await fold.getByRole("checkbox", { name: "Pokazuj filmiki w menu i na stronie startowej" }).check();
  await expect(fold.locator("summary")).toContainText("włączone");
  await page.goto("/");
  await expectKinds(["klasówkę", "prezentację", "filmik"]);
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
