import { expect, test, type Page, type Route } from "@playwright/test";
import { openFold } from "./fold";

/**
 * Prawdziwe AI bez wydawania pieniędzy: trasę /api/ai zastępuje tu udawany serwer,
 * który zachowuje się jak prawdziwy (stan, kod dostępu, wynik albo błąd).
 */
const CODE = "kreda-2026";

interface Seen {
  op: string;
  code: string | null;
  body: string;
}

async function fakeServer(page: Page, reply: (op: string, input: Record<string, unknown>) => unknown) {
  const seen: Seen[] = [];
  await page.route("**/api/ai", async (route: Route) => {
    const req = route.request();
    const body = req.postData() ?? "{}";
    const { op, input } = JSON.parse(body) as { op: string; input: Record<string, unknown> };
    const code = await req.headerValue("x-np-code");
    seen.push({ op, code, body });
    if (op === "status") {
      return route.fulfill({ json: { ok: true, result: { ready: true, codeOk: code === CODE, model: "test-model", missing: [] } } });
    }
    if (code !== CODE) return route.fulfill({ status: 401, json: { ok: false, kind: "access", message: "Zły kod." } });
    return route.fulfill({ json: reply(op, input) });
  });
  return seen;
}

const TASKS = [
  { type: "zamkniete", content: "Który ułamek jest największy?", options: ["1/2", "1/3", "1/4", "1/5"], answer: "A", points: 1, rationale: "Porównanie ułamków." },
  { type: "obliczeniowe", content: "Oblicz: 12 · 4 + 7.", answer: "55", points: 2, rationale: "Kolejność działań." },
];

test("kod dostępu w Profilu włącza prawdziwe AI", async ({ page }) => {
  const seen = await fakeServer(page, () => ({ ok: true, result: TASKS }));
  await page.goto("/");
  await expect(page.getByTestId("ai-mode")).toContainText("Prawdziwe AI czeka na kod dostępu.");
  await expect(page.getByTestId("engine")).toHaveText("Silnik: prawdziwe AI czeka na kod dostępu");

  await page.getByTestId("ai-mode").getByRole("link", { name: "Profilu" }).click();
  await page.waitForURL(/\/profil/);
  const panel = page.getByTestId("ai-access");
  await panel.getByLabel("Kod dostępu").fill("zly-kod");
  await panel.getByRole("button", { name: "Zapisz i sprawdź" }).click();
  await expect(panel.getByTestId("ai-access-state")).toContainText("Ten kod nie pasuje.");

  await panel.getByLabel("Nowy kod dostępu").fill(CODE);
  await panel.getByRole("button", { name: "Zapisz i sprawdź" }).click();
  await expect(panel.getByTestId("ai-access-state")).toContainText("Działa. Propozycje pisze prawdziwe AI (OpenAI, model test-model).");
  await expect(page.getByTestId("ai-mode")).toHaveText("Prawdziwe AI jest włączone. Każdą propozycję i tak sprawdzasz Ty.");

  // Imię z profilu zostaje w przeglądarce. Profil zapisuje się sam, bez przycisku.
  await page.getByRole("textbox", { name: "Jak się do Ciebie zwracać?" }).fill("Pani Anna");
  await expect(page.getByTestId("profile-saved")).toContainText("Zmiany zapisują się same");

  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByLabel("Temat", { exact: true }).fill("ułamki zwykłe");
  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  await expect(page.getByTestId("inbox-summary")).toHaveText("Czeka na Twoją decyzję: 2");
  await expect(page.getByText("Który ułamek jest największy?")).toBeVisible();

  const tasks = seen.find((s) => s.op === "tasks");
  expect(tasks?.code).toBe(CODE);
  expect(tasks?.body).toContain("ułamki zwykłe");
  expect(tasks?.body).not.toContain("Pani Anna");
});

test("przedmiot i klasa wpisane przy klasówce idą do AI zamiast tych z profilu", async ({ page }) => {
  const seen = await fakeServer(page, () => ({ ok: true, result: TASKS }));
  // Nauczyciel historii, WOS i przedsiębiorczości: w profilu jeden przedmiot, klasówka z innego.
  await page.addInitScript((code) => {
    localStorage.setItem("np.aiCode", JSON.stringify(code));
    localStorage.setItem("np.ui.welcomed", "true");
    localStorage.setItem("np.profile", JSON.stringify({ subject: "historia", level: "liceum, klasa 2" }));
  }, CODE);
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  const more = await openFold(page, "exam-more");
  await more.getByRole("textbox", { name: "Przedmiot" }).fill("WOS");
  await more.getByRole("textbox", { name: "Klasa / poziom" }).fill("liceum, klasa 3");
  await page.getByLabel("Temat", { exact: true }).fill("trójpodział władzy");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  await expect(page.getByText("Który ułamek jest największy?")).toBeVisible();

  const tasks = seen.find((s) => s.op === "tasks");
  const profile = (JSON.parse(tasks?.body ?? "{}") as { input: { profile: { subject: string; level: string } } }).input.profile;
  expect(profile.subject).toBe("WOS");
  expect(profile.level).toBe("liceum, klasa 3");
});

test("błąd prawdziwego AI: komunikat z serwera i „Spróbuj jeszcze raz”", async ({ page }) => {
  let fail = true;
  await fakeServer(page, () => {
    if (fail) {
      fail = false;
      return { ok: false, kind: "budget", message: "Dzisiejszy limit wydatków na AI się wyczerpał." };
    }
    return { ok: true, result: TASKS };
  });
  await page.goto("/profil");
  await page.evaluate((code) => localStorage.setItem("np.aiCode", JSON.stringify(code)), CODE);
  await page.goto("/klasowki");
  await expect(page.getByTestId("ai-mode")).toContainText("Prawdziwe AI jest włączone.");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByLabel("Temat", { exact: true }).fill("ułamki zwykłe");
  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  const alert = page.getByTestId("ai-error");
  await expect(alert).toContainText("Dzisiejszy limit wydatków na AI się wyczerpał.");
  await alert.getByRole("button", { name: "Spróbuj jeszcze raz" }).click();
  await expect(page.getByTestId("inbox-summary")).toHaveText("Czeka na Twoją decyzję: 2");
});

test("bez kodu AI nie podsuwa szablonów: komunikat z drogą do Profilu, żadnych kart", async ({ page }) => {
  const seen = await fakeServer(page, () => ({ ok: true, result: TASKS }));
  await page.addInitScript(() => localStorage.setItem("np.ui.welcomed", "true"));
  await page.goto("/klasowki");
  await expect(page.getByTestId("ai-mode")).toContainText("Do tego czasu AI nie przygotuje propozycji.");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByLabel("Temat", { exact: true }).fill("unia lubelska");
  await page.getByRole("button", { name: "Poproś AI o propozycje" }).click();
  await expect(page.getByTestId("ai-error")).toContainText("AI czeka na kod dostępu. Wpisz go w Profilu");
  await expect(page.getByTestId("inbox-card")).toHaveCount(0);
  expect(seen.some((s) => s.op === "tasks")).toBe(false);
});

test("powitanie pyta o kod dostępu, gdy strona ma prawdziwe AI", async ({ page }) => {
  await fakeServer(page, () => ({ ok: true, result: TASKS }));
  await page.goto("/");
  const welcome = page.getByTestId("welcome");
  await expect(welcome.getByRole("heading")).toHaveText("Zanim zaczniesz: 4 krótkie pytania");
  await welcome.getByRole("textbox", { name: "Czego uczysz?" }).fill("historia");
  const code = welcome.getByLabel("Kod dostępu do AI");
  await code.fill("zly-kod");
  await welcome.getByRole("button", { name: "Gotowe, zaczynamy" }).click();
  await expect(page.getByTestId("welcome-code-error")).toContainText("Ten kod nie pasuje.");
  await expect(welcome).toBeVisible();

  await code.fill(CODE);
  await welcome.getByRole("button", { name: "Gotowe, zaczynamy" }).click();
  await expect(welcome).toHaveCount(0);
  await expect(page.getByTestId("ai-mode")).toHaveText("Prawdziwe AI jest włączone. Każdą propozycję i tak sprawdzasz Ty.");
  await page.goto("/profil");
  await expect(page.getByRole("textbox", { name: "Przedmiot" })).toHaveValue("historia");
});
