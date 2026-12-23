import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openFold } from "./fold";
import { addOwnTask, goStep, newExam, openTask } from "./zadanie";

/**
 * Grupy A i B oraz skala ocen, klikane jak przez nauczyciela.
 * Grupę B robi logika: zmienia liczby tam, gdzie sama umie policzyć klucz, przestawia odpowiedzi
 * zadań zamkniętych, a resztę zostawia i mówi dlaczego. Skala ocen to progi z profilu
 * przeliczone na punkty klasówki.
 */
test("grupa B: inne liczby z policzonym kluczem, inna kolejność odpowiedzi i własna wersja", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await newExam(page);
  await page.getByLabel("Tytuł klasówki").fill("Sprawdzian próbny");

  // Grupy są w kroku „Wydruk”: to rzadszy wybór niż samo pobranie arkusza.
  await goStep(page, "Wydruk");
  await openFold(page, "exam-groups");
  const panel = page.getByTestId("group-panel");
  await expect(panel.getByRole("button", { name: "Utwórz grupę B" })).toBeDisabled();

  await goStep(page, "Zadania");
  await addOwnTask(page, { type: "obliczeniowe", content: "Oblicz: 12 · 3 + 4.", key: "40" });
  await addOwnTask(page, { type: "zamkniete", content: "Które organelle prowadzą fotosyntezę?", key: "B", options: ["Mitochondria", "Chloroplasty", "Rybosomy"] });
  await addOwnTask(page, { type: "otwarte", content: "Wyjaśnij, czym jest fotosynteza.", key: "definicja i przykład" });
  const items = page.getByTestId("exam-item");
  await expect(items).toHaveCount(3);
  await expect(page.getByTestId("variant-b")).toHaveCount(0);

  await goStep(page, "Wydruk");
  await openFold(page, "exam-groups");
  await panel.getByRole("button", { name: "Utwórz grupę B" }).click();
  const summary = page.getByTestId("group-b-summary");
  await expect(summary).toHaveText("Grupa B: inne liczby: 1 · inna kolejność odpowiedzi: 1 · bez zmian: 1.");
  // Przełącznik A/B na blacie pokazuje kartkę drugiej grupy.
  const sheet = page.getByTestId("sheet");
  await expect(sheet).toContainText("Oblicz: 12 · 3 + 4.");
  await page.getByRole("group", { name: "Grupa na kartce" }).getByRole("button", { name: "B", exact: true }).click();
  await expect(sheet).not.toContainText("Oblicz: 12 · 3 + 4.");
  await expect(sheet).toContainText("Grupa B");
  await goStep(page, "Zadania");
  await openTask(page, 0);

  // Rachunek: inne liczby, a klucz policzyła logika (i zgadza się z treścią).
  const calc = items.nth(0).getByTestId("variant-b");
  await expect(calc).toContainText("inne liczby, klucz policzony przez aplikację");
  await expect(calc).toContainText("Aplikacja zmieniła liczby i sama policzyła klucz:");
  const first = (await calc.locator("p.whitespace-pre-wrap").first().innerText()).trim();
  const m = /^Oblicz: (\d+) · (\d+) \+ (\d+)\.$/.exec(first);
  expect(m, first).not.toBeNull();
  expect(first).not.toBe("Oblicz: 12 · 3 + 4.");
  const expected = Number(m![1]) * Number(m![2]) + Number(m![3]);
  await expect(calc).toContainText(`Klucz: ${expected}`);
  await expect(calc.getByTestId("truth-box")).toHaveCount(0);

  await calc.getByRole("button", { name: "Wylosuj inne liczby" }).click();
  await expect(calc.locator("p.whitespace-pre-wrap").first()).not.toHaveText(first);

  await openTask(page, 1);
  // Zadanie zamknięte: te same odpowiedzi w innej kolejności, klucz wskazuje dalej chloroplasty.
  const closed = items.nth(1).getByTestId("variant-b");
  await expect(closed).toContainText("inna kolejność odpowiedzi");
  const options = (await closed.locator("li").allInnerTexts()).map((t) => t.replace("✓ klucz", "").replace(/\s+/g, " ").trim());
  expect(options.map((o) => o.slice(3)).sort()).toEqual(["Chloroplasty", "Mitochondria", "Rybosomy"]);
  expect(options).not.toEqual(["A. Mitochondria", "B. Chloroplasty", "C. Rybosomy"]);
  const letter = options.find((o) => o.endsWith("Chloroplasty"))![0];
  await expect(closed).toContainText(`${letter}. Chloroplasty ✓ klucz`);

  await openTask(page, 2);
  // Zadanie otwarte: logika mówi wprost, że go nie zmienia. Nauczyciel wpisuje własną wersję.
  const open = items.nth(2).getByTestId("variant-b");
  await expect(open).toContainText("to samo zadanie co w grupie A");
  await expect(open).toContainText("Aplikacja nie umie zmienić tego zadania tak, żeby być pewną klucza");
  await open.getByRole("button", { name: "✎ Wpisz własną wersję B" }).click();
  await open.getByLabel("Treść zadania").fill("Wyjaśnij, po co roślinom fotosynteza.");
  await expect(open).toContainText("(jak w grupie A)");
  await open.getByRole("button", { name: "Zapisz wersję B" }).click();
  await expect(open).toContainText("Twoja wersja");
  await expect(open).toContainText("Wyjaśnij, po co roślinom fotosynteza.");

  // Zły klucz w grupie A: logika nie buduje na nim wersji B. Po poprawce wersja B wraca sama.
  const a = await openTask(page, 0);
  await a.getByRole("button", { name: "✎ Popraw", exact: true }).click();
  await a.getByLabel("Odpowiedź / klucz").fill("41");
  await a.getByRole("button", { name: "Zapisz", exact: true }).click();
  await expect(calc).toContainText("Klucz grupy A nie zgadza się z rachunkiem z treści");
  await a.getByRole("button", { name: "✎ Popraw", exact: true }).click();
  await a.getByLabel("Odpowiedź / klucz").fill("40");
  await a.getByRole("button", { name: "Zapisz", exact: true }).click();
  await expect(calc).toContainText("inne liczby, klucz policzony przez aplikację");

  // Eksport: osobne pliki dla każdej grupy, z grupą w nazwie.
  await goStep(page, "Wydruk");
  await expect(summary).toHaveText("Grupa B: inne liczby: 1 · inna kolejność odpowiedzi: 1 · Twoja wersja: 1.");
  const exportPanel = page.getByTestId("export-panel");
  await expect(exportPanel.getByTestId("export-group-A")).toBeVisible();
  for (const [name, file] of [
    ["Grupa B, klucz odpowiedzi (PDF)", "sprawdzian-probny-grupa-b-klucz.pdf"],
    ["Grupa A, arkusz dla ucznia (PDF)", "sprawdzian-probny-grupa-a.pdf"],
    ["Grupa B, arkusz dostosowany (PDF)", "sprawdzian-probny-grupa-b-dostosowany.pdf"],
  ]) {
    const downloading = page.waitForEvent("download");
    await exportPanel.getByRole("button", { name }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe(file);
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  }
  const docx = page.waitForEvent("download");
  await exportPanel.getByRole("button", { name: "Grupa B, arkusz dla ucznia (Word)" }).click();
  expect((await docx).suggestedFilename()).toBe("sprawdzian-probny-grupa-b.docx");

  // Grupa B i własna wersja zostają po odświeżeniu, a usunięcie grupy wymaga potwierdzenia.
  await page.reload();
  await expect(page.getByTestId("variant-b")).toHaveCount(3);
  await expect(items.nth(2).getByTestId("variant-b")).toContainText("Wyjaśnij, po co roślinom fotosynteza.");
  // Klasówka z grupą B ma sekcję grup od razu otwartą.
  await goStep(page, "Wydruk");
  await expect(page.getByTestId("exam-groups")).toHaveAttribute("open", "");
  await panel.getByRole("button", { name: "Usuń grupę B" }).click();
  await expect(panel).toContainText("Usunąć grupę B razem z Twoimi wersjami zadań (1)?");
  await panel.getByRole("button", { name: "Tak, usuń grupę B" }).click();
  await expect(exportPanel.getByTestId("export-group-A")).toHaveCount(0);
  await goStep(page, "Zadania");
  await expect(page.getByTestId("variant-b")).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("skala ocen: progi z profilu przeliczone na punkty klasówki", async ({ page }) => {
  await newExam(page);
  const url = page.url();
  const exportPanel = page.getByTestId("export-panel");
  await goStep(page, "Wydruk");
  await openFold(page, "exam-grades");
  await expect(exportPanel).toContainText("Skala pojawi się, gdy klasówka będzie miała punkty.");

  // Dwa zadania po 10 punktów: razem 20.
  await goStep(page, "Zadania");
  for (const content of ["Zadanie pierwsze", "Zadanie drugie"]) await addOwnTask(page, { type: "otwarte", content, points: "10" });
  await goStep(page, "Wydruk");
  await openFold(page, "exam-grades");
  const preview = exportPanel.getByTestId("grade-preview");
  const rows = preview.locator("tbody tr");
  await expect(rows).toHaveCount(6);
  await expect(rows.nth(0)).toHaveText("niedostateczny (1)poniżej 30%0–5");
  await expect(rows.nth(1)).toHaveText("dopuszczający (2)od 30%6–9");
  await expect(rows.nth(5)).toHaveText("celujący (6)od 100%20");
  await expect(exportPanel).toContainText("Razem 20 pkt.");

  // Nauczyciel ustawia własne progi w profilu.
  await exportPanel.getByRole("link", { name: "profilu" }).click();
  await page.waitForURL(/\/profil$/);
  await openFold(page, "profile-grades");
  const scale = page.getByTestId("grade-scale");
  await expect(scale.getByTestId("grade-row")).toHaveCount(6);
  const second = scale.getByLabel("Próg oceny 2 w procentach");
  await second.fill("60");
  await second.blur();
  // Próg wyższy niż następny: błąd po polsku, a zmiany czekają z zapisem na poprawkę.
  await expect(scale.getByTestId("grade-error")).toHaveText(
    "Próg oceny „dostateczny (3)” musi być wyższy niż próg poprzedniej oceny (60%).",
  );
  await expect(page.getByTestId("profile-saved")).toContainText("Zmiany czekają na poprawkę skali ocen.");
  await second.fill("40");
  await second.blur();
  await expect(scale.getByTestId("grade-error")).toHaveCount(0);
  await scale.getByLabel("Nazwa oceny 2").fill("dop");
  await expect(page.getByTestId("profile-saved")).toContainText("Zmiany zapisują się same");
  // Po poprawce sekcja zostaje otwarta: nie zwija się nauczycielowi pod ręką.
  await expect(page.getByTestId("profile-grades")).toHaveAttribute("open", "");

  await page.goto(url);
  await goStep(page, "Wydruk");
  await openFold(page, "exam-grades");
  await expect(rows.nth(0)).toHaveText("niedostateczny (1)poniżej 40%0–7");
  await expect(rows.nth(1)).toHaveText("dopod 40%8–9");

  // Skala w kluczu to wybór nauczyciela, zapamiętany przy klasówce.
  await exportPanel.getByLabel("Skala ocen w kluczu odpowiedzi").uncheck();
  await expect(preview).toHaveCount(0);
  await page.reload();
  await goStep(page, "Wydruk");
  await openFold(page, "exam-grades");
  await expect(exportPanel.getByLabel("Skala ocen w kluczu odpowiedzi")).not.toBeChecked();
});
