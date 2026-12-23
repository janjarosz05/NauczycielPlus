import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { addOwnTask, goStep, newExam, type OwnTask } from "./zadanie";

/**
 * Wydruk klasówki, klikany jak przez nauczyciela historii: zwykły arkusz, który algorytm „mniej kartek”
 * mieści na jednej stronie, i wersja dostosowana tej samej klasówki (większe pismo, ramki, polecenia).
 * Liczbę stron czytamy z pobranego pliku, bo liczy się kartka, i sprawdzamy, że podgląd na ekranie dzieli się tak samo.
 */
const TASKS: OwnTask[] = [
  { type: "zamkniete", content: "W którym roku zawarto unię lubelską?", key: "B", points: "1", options: ["1385", "1569", "1573", "1791"] },
  { type: "prawda-falsz", content: "Artykuły henrykowskie jako pierwszy zaprzysiągł Henryk Walezy w 1573 roku.", key: "Prawda", points: "1" },
  { type: "uzupelnianie", content: "Pierwszą wolną elekcję przeprowadzono w roku ________, a królem wybrano ________________.", key: "1573, Henryk Walezy", points: "2" },
  {
    type: "zamkniete",
    content: "Konfederacja warszawska z 1573 roku zapewniała szlachcie:",
    key: "A",
    points: "1",
    options: ["wolność wyznania", "zniesienie pańszczyzny", "dziedziczność tronu", "zwolnienie z podatków"],
  },
  { type: "otwarte", content: "Wyjaśnij, dlaczego XVI wiek nazywa się „złotym wiekiem” Rzeczypospolitej. Podaj dwa argumenty.", key: "Np. eksport zboża, tolerancja, renesans.", points: "3" },
  { type: "otwarte", content: "Opisz jedną zasadę demokracji szlacheckiej i oceń jej skutki dla państwa.", key: "Np. liberum veto.", points: "3" },
];

/** Liczba stron w pliku PDF: każda strona to jeden słownik /Type /Page. */
const pageCount = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;

async function download(page: Page, name: string) {
  const downloading = page.waitForEvent("download");
  await page.getByTestId("export-panel").getByRole("button", { name, exact: true }).click();
  const file = await downloading;
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  return { name: file.suggestedFilename(), pages: pageCount(bytes), text: bytes.toString("latin1") };
}

test("wydruk: zwykły arkusz mieści się na jednej kartce, wersja dostosowana ma więcej miejsca", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await newExam(page);
  await page.getByLabel("Tytuł klasówki").fill("Rzeczpospolita w XVI wieku");
  for (const t of TASKS) await addOwnTask(page, t);
  await expect(page.getByTestId("exam-item")).toHaveCount(TASKS.length);
  await goStep(page, "Wydruk");
  await expect(page.getByTestId("export-panel")).toContainText("W pliku: 6 zadań, razem 11 pkt.");
  await expect(page.getByTestId("adapted-hint")).toContainText("te same zadania i ten sam klucz");

  // Zwykły układ wychodzi na drugą stronę tylko ostatnim zadaniem, więc algorytm ściska go do jednej.
  const sheet = await download(page, "Arkusz dla ucznia (PDF)");
  expect(sheet.name).toBe("rzeczpospolita-w-xvi-wieku.pdf");
  expect(sheet.pages).toBe(1);
  // Kartka na ekranie dzieli się na strony tak samo jak plik.
  const pages = page.getByTestId("sheet").locator("[data-page]");
  await expect(pages).toHaveCount(sheet.pages);

  // Wersja dostosowana: ten sam plik z innym układem; nie jest ściskana, więc zajmuje więcej kartek.
  const adapted = await download(page, "Arkusz dostosowany (PDF)");
  expect(adapted.name).toBe("rzeczpospolita-w-xvi-wieku-dostosowany.pdf");
  expect(adapted.pages).toBeGreaterThan(1);
  await expect(page.getByTestId("sheet")).toContainText("Zakreśl literę przy jednej dobrej odpowiedzi.");
  await expect(pages).toHaveCount(adapted.pages);

  const key = await download(page, "Klucz odpowiedzi (PDF)");
  await expect(page.getByTestId("sheet")).toContainText("Np. eksport zboża, tolerancja, renesans.");
  await expect(pages).toHaveCount(key.pages);

  const word = page.waitForEvent("download");
  await page.getByTestId("export-panel").getByRole("button", { name: "Arkusz dostosowany (Word)" }).click();
  expect((await word).suggestedFilename()).toBe("rzeczpospolita-w-xvi-wieku-dostosowany.docx");
  expect(errors).toEqual([]);
});
