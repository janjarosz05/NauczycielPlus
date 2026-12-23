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
  // W trakcie widać, że to poprawka, a nie zwykłe pisanie. Udawane AI poprawia scenę w 0,4 s, więc strona szuka
  // tego napisu w każdej klatce, i to jeszcze przed kliknięciem.
  const fixing = page.waitForFunction(() =>
    document.body.innerText.includes("Automatyczna kontrola ma uwagi do pierwszej wersji. AI poprawia scenę…"),
  );
  await page.getByRole("button", { name: "Zatwierdzam scenariusz" }).click();
  await fixing;

  // Na ekranie leży jedna scena naraz: przechodzimy po taśmie.
  const card = page.getByTestId("scene-card");
  const scenes = page.getByRole("list", { name: "Sceny" }).getByRole("button");
  const fixes = page.getByTestId("auto-fix");
  async function everyScene() {
    await expect(scenes).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await scenes.nth(i).click();
      await expect(page.getByTestId("scene-player").locator("canvas")).toBeVisible();
      // Trzy pierwsze sceny mają ślad poprawki, czwarta przeszła kontrolę od razu.
      await expect(fixes).toHaveCount(i < 3 ? 1 : 0);
    }
  }
  await everyScene();
  expect(await page.evaluate(() => localStorage.getItem("np.debug.aiSloppy"))).toBeNull();

  // Błąd formy: parser nie przepuścił pierwszej wersji, poprawioną da się pokazać.
  await scenes.nth(0).click();
  await expect(card.getByTestId("auto-fix")).toContainText("AI poprawiło scenę po uwagach automatycznej kontroli.");
  await expect(card.getByTestId("auto-fix")).toContainText("Kontrola miała 1 uwagę do pierwszej wersji");
  await card.getByText("Co kontrola odesłała do AI (1)").click();
  await expect(card.getByTestId("auto-fix")).toContainText("Linia 2: Czas sceny to od 2 do 30 sekund.");

  // Błąd treści: strażnik prawdy złapał punkt obok wykresu, po poprawce nie ma problemów.
  // (Którą funkcję wybierze udawane AI, zależy od wariantu, więc wzoru tu nie sprawdzamy.)
  await scenes.nth(2).click();
  await card.getByText("Co kontrola odesłała do AI (1)").click();
  await expect(card.getByTestId("auto-fix")).toContainText(/Punkt \(.+\) nie leży na wykresie y = /);
  await expect(card.getByTestId("truth-box")).not.toContainText("problem");
  await expect(card.getByRole("button", { name: "✓ Akceptuj", exact: true })).toBeVisible();

  // Czwarta scena przeszła kontrolę od razu, więc nie ma przy niej śladu poprawki.
  await scenes.nth(3).click();
  await expect(card.getByTestId("auto-fix")).toHaveCount(0);

  // Ślad jest zapisany razem ze sceną i zostaje po decyzji nauczyciela.
  await scenes.nth(2).click();
  await card.getByRole("button", { name: "✓ Akceptuj", exact: true }).click();
  await page.reload();
  await everyScene();
  await scenes.nth(2).click();
  await expect(card).toContainText("W filmiku (z AI, zaakceptowana)");
  await expect(card.getByTestId("auto-fix")).toContainText("AI poprawiło scenę po uwagach automatycznej kontroli.");
});
