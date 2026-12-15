import { expect, test, type Page, type Route } from "@playwright/test";
import { openFold } from "./fold";

/**
 * Klasówka z tekstu lekcji: nauczyciel wkleja fragment podręcznika, AI układa zadania tylko z niego,
 * a logika przy każdym zadaniu pokazuje, skąd jest, i zgłasza daty albo cytaty, których w tekście nie ma.
 */
const LESSON = `Unia lubelska

W 1569 r. na sejmie w Lublinie Korona Królestwa Polskiego i Wielkie Księstwo Litewskie zawarły unię realną. Powstało jedno państwo, nazywane Rzecząpospolitą Obojga Narodów. Unię podpisał król Zygmunt II August, ostatni władca z dynastii Jagiellonów.

Oba państwa miały odtąd wspólnego monarchę, wspólny sejm walny i wspólną politykę zagraniczną. Króla wybierano razem, a sejmy obradowały w Warszawie. Litwa zachowała jednak własny skarb, wojsko, urzędy i prawo.

Przed zawarciem unii król przyłączył do Korony Podlasie, Wołyń i Kijowszczyznę. Dzięki temu szlachta polska zyskała nowe ziemie na wschodzie. Część możnowładców litewskich sprzeciwiała się unii, bo obawiała się utraty wpływów.

Po śmierci Zygmunta Augusta w 1572 r. wygasła dynastia Jagiellonów. Szlachta po raz pierwszy wybrała króla w wolnej elekcji. W 1573 r. królem został Henryk Walezy, który musiał zaprzysiąc artykuły henrykowskie i pacta conventa.`;

async function newExamWithLesson(page: Page) {
  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByLabel("Temat", { exact: true }).fill("unia lubelska");
  const fold = await openFold(page, "exam-material");
  await fold.getByRole("textbox", { name: "Tekst lekcji" }).fill(LESSON);
  await expect(fold.getByTestId("material-count")).toContainText("4 fragmenty");
  await expect(fold.locator(":scope > summary")).toContainText("4 fragmenty · zadania tylko z tego tekstu");
}

test("zadania z tekstu lekcji: „skąd” przy każdym zadaniu i prośba o pominięte fragmenty", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newExamWithLesson(page);

  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o zadania z tekstu lekcji" }).click();
  const cards = page.getByTestId("inbox-card");
  await expect(cards).toHaveCount(2);
  // Zdanie z tekstu jest już w odpowiedziach zadania zamkniętego: zostaje sam numer fragmentu.
  await expect(cards.nth(0).getByTestId("task-source")).toHaveText("Skąd: fragment 1 tekstu lekcji (to zdanie jest w zadaniu)");
  await expect(cards.nth(1).getByTestId("task-source")).toContainText("Skąd: fragment 2 tekstu lekcji");
  // Zadania z tekstu nie mają uwag strażnika: cytat jest w tekście, daty i nazwy też.
  await expect(cards.nth(0).getByTestId("truth-box")).not.toContainText("✗");
  await expect(cards.nth(0).getByTestId("truth-box")).not.toContainText("?");

  await cards.nth(0).getByRole("button", { name: "✓ Akceptuj" }).click();
  await page.getByTestId("inbox-card").first().getByRole("button", { name: "✓ Akceptuj" }).click();
  await expect(page.getByTestId("exam-item")).toHaveCount(2);
  await expect(page.getByTestId("exam-item").first().getByTestId("task-source")).toContainText("fragment 1");

  const cover = page.getByTestId("coverage");
  await expect(cover).toContainText("zadania w klasówce sprawdzają 2 z 4 fragmentów.");
  await cover.getByText("Fragmenty bez zadań w klasówce (2)").click();
  await expect(cover).toContainText("Fragment 3: Przed zawarciem unii");
  await cover.getByRole("button", { name: "Poproś AI o 2 zadania z pominiętych fragmentów" }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0).getByTestId("task-source")).toContainText("fragment 3");
  await expect(cards.nth(1).getByTestId("task-source")).toContainText("fragment 4");
  await expect(cover).toContainText("Pozostałe fragmenty mają już propozycje, które czekają na Twoją decyzję.");

  for (let i = 0; i < 2; i++) await page.getByTestId("inbox-card").first().getByRole("button", { name: "✓ Akceptuj" }).click();
  await expect(cover).toContainText("sprawdzają 4 z 4 fragmentów.");
  await expect(cover.getByRole("button")).toHaveCount(0);

  // Tekst lekcji zostaje w klasówce po odświeżeniu.
  await page.reload();
  await expect(page.getByTestId("exam-material")).toHaveAttribute("open", "");
  await expect(page.getByRole("textbox", { name: "Tekst lekcji" })).toHaveValue(LESSON);
  expect(errors).toEqual([]);
});

test("prawdziwe AI z tekstem lekcji: cytat spoza tekstu i obca data są zgłoszone", async ({ page }) => {
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/ai", async (route: Route) => {
    const { op, input } = JSON.parse(route.request().postData() ?? "{}") as { op: string; input: Record<string, unknown> };
    if (op === "status") return route.fulfill({ json: { ok: true, result: { ready: true, codeOk: true, model: "test-model", missing: [] } } });
    bodies.push(input);
    return route.fulfill({
      json: {
        ok: true,
        result: [
          {
            type: "otwarte",
            content: "Wyjaśnij, dlaczego część możnowładców litewskich sprzeciwiała się unii.",
            answer: "Obawiali się utraty wpływów.",
            points: 2,
            rationale: "",
            source: "Część możnowładców litewskich sprzeciwiała się unii, bo obawiała się utraty wpływów.",
          },
          {
            type: "zamkniete",
            content: "W którym roku Henryk Walezy uciekł z Polski?",
            options: ["1574", "1569", "1572", "1580"],
            answer: "A",
            points: 1,
            rationale: "",
            source: "W 1574 r. Henryk Walezy potajemnie opuścił Kraków i wrócił do Francji.",
          },
        ],
      },
    });
  });
  await page.goto("/profil");
  await page.evaluate(() => localStorage.setItem("np.aiCode", JSON.stringify("kreda-2026")));
  await newExamWithLesson(page);
  await expect(page.getByTestId("ai-mode")).toContainText("Prawdziwe AI jest włączone.");
  await page.getByLabel("Ile propozycji?").fill("2");
  await page.getByRole("button", { name: "Poproś AI o zadania z tekstu lekcji" }).click();

  const cards = page.getByTestId("inbox-card");
  await expect(cards).toHaveCount(2);
  expect(bodies[0].material).toBe(LESSON);
  await expect(cards.nth(0).getByTestId("task-source")).toHaveText(
    "Skąd: fragment 3 tekstu lekcji„Część możnowładców litewskich sprzeciwiała się unii, bo obawiała się utraty wpływów.”",
  );
  // Cytat od AI się nie potwierdził: logika pokazuje najbliższy fragment i mówi, że to tylko „najbliżej”.
  await expect(cards.nth(1).getByTestId("task-source")).toContainText("Najbliżej: fragment 4 tekstu lekcji");
  await expect(cards.nth(0).getByRole("button", { name: "✓ Akceptuj" })).toBeVisible();

  const guard = cards.nth(1).getByTestId("truth-box");
  await expect(guard).toContainText("✗ AI powołuje się na zdanie, którego nie ma w tekście lekcji: „W 1574 r. Henryk Walezy potajemnie");
  await expect(guard).toContainText("? W tekście lekcji nie ma: 1574. Sprawdź, czy to się zgadza.");
  await expect(cards.nth(1).getByRole("button", { name: "✓ Akceptuj mimo uwag" })).toBeVisible();
});
