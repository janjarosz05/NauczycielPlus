import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { fillKey } from "./zadanie";

/**
 * Wydruk klasówki, klikany jak przez nauczyciela historii: zwykły arkusz, który algorytm „mniej kartek”
 * mieści na jednej stronie, i wersja dostosowana tej samej klasówki (większe pismo, ramki, polecenia).
 * Liczbę stron czytamy z pobranego pliku, bo liczy się kartka, a nie podgląd.
 */
const TASKS: { type: string; content: string; key: string; points: string; options?: string[] }[] = [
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

  await page.goto("/klasowki");
  await page.getByRole("button", { name: "+ Nowa klasówka" }).click();
  await page.waitForURL(/\/klasowki\/.+/);
  await page.getByLabel("Tytuł klasówki").fill("Rzeczpospolita w XVI wieku");
  for (const t of TASKS) {
    await page.getByRole("button", { name: "+ Dodaj własne zadanie" }).click();
    await page.getByLabel("Typ zadania").selectOption(t.type);
    await page.getByLabel("Treść zadania").fill(t.content);
    for (const [i, text] of (t.options ?? []).entries()) await page.getByLabel(`Odpowiedź ${"ABCD"[i]}`).fill(text);
    await fillKey(page, t.type, t.key);
    await page.getByLabel("Punkty").fill(t.points);
    await page.getByRole("button", { name: "Dodaj do klasówki" }).click();
  }
  await expect(page.getByTestId("exam-item")).toHaveCount(TASKS.length);
  await expect(page.getByTestId("export-panel")).toContainText("W pliku: 6 zadań, razem 11 pkt.");
  await expect(page.getByTestId("adapted-hint")).toContainText("te same zadania i ten sam klucz");

  // Zwykły układ wychodzi na drugą stronę tylko ostatnim zadaniem, więc algorytm ściska go do jednej.
  const sheet = await download(page, "Arkusz dla ucznia (PDF)");
  expect(sheet.name).toBe("rzeczpospolita-w-xvi-wieku.pdf");
  expect(sheet.pages).toBe(1);

  // Wersja dostosowana: ten sam plik z innym układem; nie jest ściskana, więc zajmuje więcej kartek.
  const adapted = await download(page, "Arkusz dostosowany (PDF)");
  expect(adapted.name).toBe("rzeczpospolita-w-xvi-wieku-dostosowany.pdf");
  expect(adapted.pages).toBeGreaterThan(1);

  const word = page.waitForEvent("download");
  await page.getByTestId("export-panel").getByRole("button", { name: "Arkusz dostosowany (Word)" }).click();
  expect((await word).suggestedFilename()).toBe("rzeczpospolita-w-xvi-wieku-dostosowany.docx");
  expect(errors).toEqual([]);
});
