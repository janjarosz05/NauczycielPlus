import { expect, test } from "@playwright/test";

/**
 * Pętla poprawek: zanim nauczyciel zobaczy scenę, sprawdza ją automatyczna kontrola (parser,
 * strażnik prawdy). Przy uwagach AI poprawia raz, a przy scenie zostaje ślad: co kontrola odesłała.
 * Błędną pierwszą wersję zamawiamy w udawanym AI przez localStorage (np.debug.aiSloppy = ile
 * kolejnych scen ma wyjść niedbale). Z prawdziwym modelem ten test niczego nie mówi o jakości AI.
 */
test("niedbała scena wraca do AI, a nauczyciel widzi poprawioną i ślad poprawki", async ({ page }) => {
  await page.goto("/filmiki");
  await page.getByRole("button", { name: "+ Nowy filmik" }).click();
  await page.waitForURL(/\/filmiki\/.+/);
  await page.getByLabel("Temat filmiku").fill("funkcja liniowa");
  await page.getByLabel("Ile scen?").fill("4");
  await page.getByRole("button", { name: "Poproś AI o scenariusz" }).click();
  const items = page.getByTestId("storyboard-item");
  await expect(items).toHaveCount(4);
  // Scenariusz dla matematyki: plansza, punkty, wykres, podsumowanie.

  // Trzy pierwsze sceny wyjdą niedbale: dwie z błędem formy (czas), wykres z punktem obok krzywej.
  await page.evaluate(() => localStorage.setItem("np.debug.aiSloppy", "3"));
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();

  // W trakcie widać, że to poprawka, a nie zwykłe pisanie.
  await page.getByText("Automatyczna kontrola ma uwagi do pierwszej wersji. AI poprawia scenę…").first().waitFor();

  const cards = page.getByTestId("scene-card");
  await expect(cards.locator("canvas")).toHaveCount(4);
  await expect(page.getByTestId("auto-fix")).toHaveCount(3);
  expect(await page.evaluate(() => localStorage.getItem("np.debug.aiSloppy"))).toBeNull();

  // Błąd formy: parser nie przepuścił pierwszej wersji, poprawioną da się pokazać.
  const title = cards.nth(0);
  await expect(title.getByTestId("auto-fix")).toContainText("AI poprawiło scenę po uwagach automatycznej kontroli.");
  await expect(title.getByTestId("auto-fix")).toContainText("Kontrola miała 1 uwagę do pierwszej wersji");
  await title.getByText("Co kontrola odesłała do AI (1)").click();
  await expect(title.getByTestId("auto-fix")).toContainText("Linia 2: Czas sceny to od 2 do 30 sekund.");

  // Błąd treści: strażnik prawdy złapał punkt obok wykresu, po poprawce nie ma problemów.
  // (Którą funkcję wybierze udawane AI, zależy od wariantu, więc wzoru tu nie sprawdzamy.)
  const graph = cards.nth(2);
  await graph.getByText("Co kontrola odesłała do AI (1)").click();
  await expect(graph.getByTestId("auto-fix")).toContainText(/Punkt \(.+\) nie leży na wykresie y = /);
  await expect(graph.getByTestId("truth-box")).not.toContainText("problem");
  await expect(graph.getByRole("button", { name: "✓ Akceptuj", exact: true })).toBeVisible();

  // Czwarta scena przeszła kontrolę od razu, więc nie ma przy niej śladu poprawki.
  await expect(cards.nth(3).getByTestId("auto-fix")).toHaveCount(0);

  // Ślad jest zapisany razem ze sceną i zostaje po decyzji nauczyciela.
  await graph.getByRole("button", { name: "✓ Akceptuj", exact: true }).click();
  await page.reload();
  await expect(page.getByTestId("auto-fix")).toHaveCount(3);
  await expect(cards.nth(2)).toContainText("W filmiku (z AI, zaakceptowana)");
  await expect(cards.nth(2).getByTestId("auto-fix")).toContainText("AI poprawiło scenę po uwagach automatycznej kontroli.");
});
