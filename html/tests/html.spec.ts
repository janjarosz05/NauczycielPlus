import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test, type Page } from "@playwright/test";

// Plik otwierany tak jak u nauczyciela: prosto z dysku.
const APP = pathToFileURL(path.join(__dirname, "..", "nauczyciel-plus.html")).href;
const KEY = "sk-test-1234567890abcdef";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

type Json = Record<string, unknown>;
interface Call {
  path: string;
  method: string;
  body: Json | null;
  auth: string | undefined;
}
interface Reply {
  status?: number;
  json?: unknown;
  sse?: string;
}

/** Podstawione OpenAI: każde zapytanie trafia do handler, który zwraca odpowiedź. */
async function mockOpenAI(page: Page, handler: (call: Call, n: number) => Reply) {
  const calls: Call[] = [];
  await page.route("https://api.openai.com/**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const call: Call = {
      path: new URL(req.url()).pathname,
      method: req.method(),
      body: req.method() === "POST" ? (req.postDataJSON() as Json) : null,
      auth: req.headers()["authorization"],
    };
    calls.push(call);
    const r = handler(call, calls.length);
    if (r.sse !== undefined) {
      return route.fulfill({ status: 200, headers: { ...CORS, "content-type": "text/event-stream" }, body: r.sse });
    }
    return route.fulfill({ status: r.status ?? 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(r.json ?? {}) });
  });
  return calls;
}

/** Odpowiedź Responses API z tekstem JSON (Structured Outputs). */
const respond = (obj: unknown) => ({
  json: {
    id: "resp_test",
    object: "response",
    status: "completed",
    output: [
      { type: "reasoning", id: "rs_1", summary: [] },
      { type: "message", id: "msg_1", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(obj), annotations: [] }] },
    ],
    usage: { input_tokens: 1000, output_tokens: 500 },
  },
});

async function openApp(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  await page.goto(APP);
  await expect(page.locator("h1")).toBeVisible();
  return problems;
}

async function setKey(page: Page, remember = false) {
  await page.goto(`${APP}#/ustawienia`);
  await page.fill('[data-fk="key-input"]', KEY);
  if (remember) await page.check('[data-fk="key-remember"]');
  await page.click('[data-fk="key-save"]');
  await expect(page.locator("#mode-badge")).toContainText("OpenAI · gpt-6-luna");
}

async function fillExamForm(page: Page, topic = "Ułamki zwykłe") {
  await page.fill('[data-fk="subject"]', "Matematyka");
  await page.fill('[data-fk="level"]', "klasa 6 SP");
  await page.fill('[data-fk="topic"]', topic);
}

const card = (page: Page, n: number) => page.locator("article.card").nth(n);

test("strona otwiera się z dysku bez błędów i bez naruszeń zasad bezpieczeństwa (CSP)", async ({ page }) => {
  const problems = await openApp(page);
  const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', "content");
  expect(csp).toContain("connect-src https://api.openai.com");
  expect(csp).toContain("default-src 'none'");
  for (const r of ["#/klasowki", "#/prezentacje", "#/research", "#/ustawienia", "#/pomoc"]) {
    await page.goto(`${APP}${r}`);
    await expect(page.locator("h1")).toBeVisible();
  }
  await expect(page.locator("#mode-badge")).toContainText("Tryb próbny");
  expect(problems).toEqual([]);
});

test("klasówka w trybie próbnym: plan → zadania → decyzje → wydruk tylko zaakceptowanych", async ({ page }) => {
  const problems = await openApp(page);
  await page.click('[data-fk="new-exam"]');

  // Pusty formularz: błędy przy polach i fokus na pierwszym błędnym.
  await page.click('[data-fk="plan-submit"]');
  await expect(page.getByText("Wpisz przedmiot.")).toBeVisible();
  await expect(page.locator('[data-fk="subject"]')).toBeFocused();
  await expect(page.locator('[data-fk="subject"]')).toHaveAttribute("aria-invalid", "true");

  await fillExamForm(page);
  await page.click('[data-fk="plan-submit"]');
  await expect(page.locator("#plan-heading")).toBeFocused();

  // Nauczyciel zmienia plan: pierwsze zadanie za 2 pkt.
  const pts = page.locator(".plan-row").first().locator('input[type="number"]');
  await pts.fill("2");
  await pts.blur();
  await expect(page.getByText("Razem: 6 zadań, 11 pkt")).toBeVisible();
  await page.click('[data-fk="write-tasks"]');
  await expect(page.locator(".run")).toHaveCount(0);
  await expect(page.locator(".counter")).toHaveText("6 zadań · 0 przejrzanych · 6 do decyzji");

  // Akceptuj → fokus na Cofnij.
  await card(page, 0).getByRole("button", { name: "Akceptuj" }).click();
  await expect(card(page, 0).locator(".badge-accepted")).toHaveText("Zaakceptowane");
  await expect(card(page, 0).getByRole("button", { name: "Cofnij" })).toBeFocused();
  expect(await card(page, 0).locator(".badge").nth(1).textContent()).toBe("2 pkt");

  // Odrzuć i cofnij.
  await card(page, 1).getByRole("button", { name: "Odrzuć" }).click();
  await expect(card(page, 1).locator(".badge-rejected")).toBeVisible();
  await card(page, 1).getByRole("button", { name: "Cofnij" }).click();
  await expect(card(page, 1).locator(".badge-proposal")).toBeVisible();

  // Edycja: własna wersja, potem widać „Przywróć wersję AI”.
  await card(page, 2).getByRole("button", { name: "Edytuj" }).click();
  await card(page, 2).getByLabel("Treść zadania").fill("Moja treść zadania o ułamkach.");
  await card(page, 2).getByRole("button", { name: "Zapisz moją wersję" }).click();
  await expect(card(page, 2).locator(".badge-edited")).toHaveText("Twoja wersja");
  await expect(card(page, 2).getByRole("button", { name: "Przywróć wersję AI" })).toBeVisible();

  // Odrzucone nie trafia do klasówki.
  await card(page, 3).getByRole("button", { name: "Odrzuć" }).click();
  await expect(page.locator(".counter")).toHaveText("6 zadań · 3 przejrzane · 3 do decyzji");
  await expect(page.locator(".mine-list li")).toHaveCount(2);

  // „Rozwiąż sam”: klucz schowany, aż nauczyciel go odsłoni.
  await page.check('[data-fk="hide-key"]');
  await expect(page.locator(".key")).toHaveCount(0);
  await card(page, 4).getByRole("button", { name: "Pokaż klucz" }).click();
  await expect(card(page, 4).locator(".key")).toBeVisible();

  // Wydruk: ostrzeżenie o nieprzejrzanych, w podglądzie tylko 2 zadania i skala ocen w punktach.
  await page.click('[data-fk="to-print"]');
  await expect(page.getByText("3 zadania nie zostały przejrzane.")).toBeVisible();
  const sheet = page.locator("#paper-preview .sheet").first();
  await expect(sheet.locator(".sheet-task")).toHaveCount(2);
  await expect(sheet).toContainText("Moja treść zadania o ułamkach.");
  await expect(page.locator(".grade-table caption")).toHaveText("Skala ocen (suma: 5 pkt)");
  // 5 pkt: dopuszczający od 30% = 2 pkt; bardzo dobry (90% = 5 pkt) pokrywa się z celującym, więc „—”.
  await expect(page.locator(".grade-table tbody tr").nth(1).locator("td").nth(2)).toHaveText("2");
  await expect(page.locator(".grade-table tbody tr").nth(4).locator("td").nth(2)).toHaveText("—");

  // PDF z drukowania: arkusz i klucz na osobnych stronach A4.
  // Bez prawdziwego okna drukowania: wtedy przeglądarka nie sprząta od razu zawartości do druku.
  await page.evaluate(() => (window.print = () => {}));
  await page.click('[data-fk="print-both"]');
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#print-root .sheet")).toHaveCount(2);
  await expect(page.locator(".app")).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  // Po odświeżeniu wszystko jest na miejscu, a start proponuje powrót.
  await page.goto(`${APP}#/`);
  await page.reload();
  await expect(page.locator(".resume")).toContainText("Klasówka: Ułamki zwykłe");
  await page.click('[data-fk="resume"]');
  await expect(page.locator("#paper-preview .sheet").first().locator(".sheet-task")).toHaveCount(2);
  expect(problems).toEqual([]);
});

test("OpenAI: store:false, ścisły schemat i klucz w nagłówku; strażnik łapie zły wynik w kluczu", async ({ page }) => {
  const calls = await mockOpenAI(page, (call) => {
    const format = (call.body?.text as Json)?.format as Json;
    if (format?.name === "plan_klasowki") {
      return respond({
        title: "Działania na liczbach",
        items: [
          { type: "obliczeniowe", skill: "kolejność działań", points: 2 },
          { type: "zamkniete", skill: "rozwiązywanie równań", points: 1 },
        ],
      });
    }
    const input = String(call.body?.input);
    if (input.includes("Typ: obliczeniowe")) {
      return respond({ type: "obliczeniowe", content: "Oblicz: 12 · 5 + 3.", options: null, answer: "65", solution: "60 + 3", points: 2, skill: "kolejność działań", check_note: null });
    }
    return respond({ type: "zamkniete", content: "Rozwiąż równanie: 2x + 1 = 7.", options: ["x = 2", "x = 3", "x = 4", "x = 5"], answer: "B", solution: "2x = 6", points: 1, skill: "równania", check_note: "Sprawdź, czy uczniowie znają zapis x =." });
  });
  const problems = await openApp(page);
  await setKey(page);
  await page.goto(`${APP}#/klasowki`);
  await page.click('[data-fk="new-doc"]');
  await fillExamForm(page, "Działania");
  await page.check('[data-fk="type-obliczeniowe"]');
  await page.click('[data-fk="plan-submit"]');
  await expect(page.locator(".plan-row")).toHaveCount(2);
  await expect(page.locator("h1")).toHaveText("Działania na liczbach");
  await page.click('[data-fk="write-tasks"]');
  await expect(page.locator(".run")).toHaveCount(0);

  await expect(card(page, 0).locator(".check-note")).toContainText("Klucz podaje 65, a 12 · 5 + 3 = 63.");
  await expect(card(page, 0).locator(".check-note")).toContainText("strażnik klucza");
  await expect(card(page, 1).locator(".guard-ok")).toContainText("Klucz się zgadza");
  await expect(card(page, 1).locator(".check-note")).toContainText("uwaga AI");

  expect(calls).toHaveLength(3);
  for (const c of calls) {
    expect(c.path).toBe("/v1/responses");
    expect(c.auth).toBe(`Bearer ${KEY}`);
    expect(c.body?.store).toBe(false);
    expect(c.body?.model).toBe("gpt-6-luna");
    expect((c.body?.reasoning as Json)?.effort).toBe("low");
    const format = (c.body?.text as Json).format as Json;
    expect(format.type).toBe("json_schema");
    expect(format.strict).toBe(true);
    expect((format.schema as Json).additionalProperties).toBe(false);
  }
  // Klucz domyślnie tylko w sessionStorage (do zamknięcia karty).
  const stored = await page.evaluate(() => ({ local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
  expect(stored.local).not.toContain(KEY);
  expect(stored.session).toContain(KEY);

  await page.goto(`${APP}#/ustawienia`);
  await expect(page.getByText(/Wydano w tej przeglądarce: dziś 0,00\d+ USD/)).toBeVisible();
  expect(problems).toEqual([]);
});

test("błędy OpenAI: zły klucz zatrzymuje pracę, 429 ponawia, brak środków nie ponawia; formularz zostaje", async ({ page }) => {
  let mode: "401" | "429-then-ok" | "quota" = "401";
  const calls = await mockOpenAI(page, (_call, n) => {
    if (mode === "401") return { status: 401, json: { error: { message: "Incorrect API key provided", type: "invalid_request_error", code: "invalid_api_key" } } };
    if (mode === "quota") return { status: 429, json: { error: { message: "You exceeded your current quota", type: "insufficient_quota", code: "insufficient_quota" } } };
    if (n === 2) return { status: 429, json: { error: { message: "Rate limit reached", type: "requests", code: "rate_limit_exceeded" } } };
    return respond({ title: "Plan", items: [{ type: "otwarte", skill: "wyjaśnianie", points: 3 }] });
  });
  const problems = await openApp(page);
  await setKey(page);
  await page.goto(`${APP}#/klasowki`);
  await page.click('[data-fk="new-doc"]');
  await fillExamForm(page);
  await page.click('[data-fk="plan-submit"]');
  await expect(page.locator(".notice-error")).toContainText("Klucz API nie działa");
  await expect(page.locator(".notice-error").getByRole("link", { name: "Otwórz Ustawienia" })).toBeVisible();
  await expect(page.locator('[data-fk="topic"]')).toHaveValue("Ułamki zwykłe");
  expect(calls).toHaveLength(1);

  mode = "429-then-ok";
  await page.click('[data-fk="plan-submit"]');
  await expect(page.locator(".plan-row")).toHaveCount(1, { timeout: 15_000 });
  expect(calls).toHaveLength(3); // 401, potem 429 i udana powtórka

  mode = "quota";
  await page.click('[data-fk="step-opis"]');
  await page.click('[data-fk="plan-submit"]');
  await expect(page.locator(".notice-error")).toContainText("skończyły się środki");
  expect(calls).toHaveLength(4);
  // Konsola przeglądarki loguje odrzucone odpowiedzi HTTP; to oczekiwane, inne błędy nie.
  expect(problems.filter((p) => !/status of (401|429)/.test(p))).toEqual([]);
});

function sse(events: Json[]) {
  return events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
}

test("research: tekst na bieżąco, źródła z wyszukiwania, do notatki tylko sprawdzone źródła", async ({ page }) => {
  const p1 = "Fotosynteza zachodzi w chloroplastach. Potrzebuje światła, wody i dwutlenku węgla.";
  const p2 = "Częsty błąd uczniów: rośliny nie pobierają pokarmu z gleby, tylko wytwarzają go same.";
  const full = `${p1}\n\n${p2}`;
  const calls = await mockOpenAI(page, () => ({
    sse: sse([
      { type: "response.created", response: { status: "in_progress" } },
      { type: "response.output_text.delta", delta: p1.slice(0, 30) },
      { type: "response.output_text.delta", delta: p1.slice(30) + "\n\n" },
      { type: "response.output_text.delta", delta: p2 },
      {
        type: "response.completed",
        response: {
          status: "completed",
          output: [
            { type: "web_search_call", id: "ws_1", status: "completed" },
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: full,
                  annotations: [
                    { type: "url_citation", url: "https://pl.wikipedia.org/wiki/Fotosynteza", title: "Fotosynteza – Wikipedia", start_index: 5, end_index: 30 },
                    { type: "url_citation", url: "https://example.edu/bledy", title: "Błędy uczniów", start_index: p1.length + 5, end_index: p1.length + 20 },
                    { type: "url_citation", url: "javascript:alert(1)", title: "Zły odnośnik", start_index: 0, end_index: 3 },
                  ],
                },
              ],
            },
          ],
          usage: { input_tokens: 2000, output_tokens: 300 },
        },
      },
    ]),
  }));
  const problems = await openApp(page);
  await setKey(page);
  await page.goto(`${APP}#/research`);
  await page.click('[data-fk="new-doc"]');
  await page.fill('[data-fk="question"]', "Błędne przekonania o fotosyntezie");
  await page.check('[data-fk="mode-web"]');
  await page.click('[data-fk="research-submit"]');
  await expect(page.locator("article.card")).toHaveCount(2);
  await expect(card(page, 0)).toContainText(p1);
  await expect(page.locator(".sources li")).toHaveCount(2);
  await expect(card(page, 0).getByRole("link")).toHaveText("[1] Fotosynteza – Wikipedia");
  await expect(page.locator('a[href^="javascript"]')).toHaveCount(0);

  const body = calls[0].body as Json;
  expect(body.stream).toBe(true);
  expect(body.store).toBe(false);
  expect(body.tools).toEqual([{ type: "web_search" }]);
  expect(body.text).toBeUndefined();

  await page.check('[data-fk="src-0"]');
  await card(page, 0).getByRole("button", { name: "Akceptuj" }).click();
  await card(page, 1).getByRole("button", { name: "Akceptuj" }).click();
  await page.click('[data-fk="to-note"]');
  const note = page.locator(".note-text");
  await expect(note).toContainText(p2);
  await expect(note).toContainText("https://pl.wikipedia.org/wiki/Fotosynteza");
  await expect(note).not.toContainText("example.edu");
  expect(problems).toEqual([]);
});

test("prezentacja w trybie próbnym: konspekt → slajdy → pokaz z klawiatury", async ({ page }) => {
  const problems = await openApp(page);
  await page.click('[data-fk="new-pres"]');
  await page.fill('[data-fk="subject"]', "Biologia");
  await page.fill('[data-fk="level"]', "klasa 7");
  await page.fill('[data-fk="topic"]', "Fotosynteza");
  await page.fill('[data-fk="count"]', "4");
  await page.click('[data-fk="outline-submit"]');
  await expect(page.locator(".plan-row")).toHaveCount(4);
  const second = await page.locator(".plan-row").nth(1).locator("input").first().inputValue();
  await page.locator(".plan-row").nth(1).getByRole("button", { name: /w górę/ }).click();
  await expect(page.locator(".plan-row").first().locator("input").first()).toHaveValue(second);
  await page.click('[data-fk="write-slides"]');
  await expect(page.locator(".run")).toHaveCount(0);
  await expect(page.locator("article.card")).toHaveCount(4);
  for (let i = 0; i < 4; i++) await card(page, i).getByRole("button", { name: "Akceptuj" }).click();
  await page.click('[data-fk="to-show"]');

  // Motyw tej prezentacji: Noc. Zmienia tylko wygląd, treść slajdów zostaje.
  await page.locator("summary", { hasText: "Wygląd slajdów: Szałwia" }).click();
  await page.locator('label:has([data-fk="pres-theme-noc"])').click();
  await expect(page.locator("summary", { hasText: "Wygląd slajdów: Noc" })).toBeVisible();
  await expect(page.locator(".thumbs .slide")).toHaveCount(5);
  await expect(page.locator(".thumbs .slide").first()).toHaveAttribute("data-theme", "noc");
  await expect(page.locator(".thumbs .slide").nth(1)).toHaveCSS("background-color", "rgb(21, 26, 34)");
  await expect(page.locator(".thumbs .slide").nth(1).locator(".slide-title")).toHaveText(second);

  // Pokaz: najpierw slajd tytułowy z opisu prezentacji, potem slajdy w kolejności z konspektu.
  await page.click('[data-fk="show-start"]');
  await expect(page.locator(".show-counter")).toHaveText("Slajd 1 z 5");
  await expect(page.locator(".show .cover-title")).toHaveText("Fotosynteza");
  await expect(page.locator(".show .cover-sub")).toHaveText("Biologia · klasa 7");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".show-counter")).toHaveText("Slajd 2 z 5");
  await expect(page.locator(".show .slide-title")).toHaveText(second);
  await page.keyboard.press("Escape");
  await expect(page.locator(".show")).toHaveCount(0);
  await expect(page.locator('[data-fk="show-start"]')).toBeFocused();

  // Wydruk czarno na białym: te same slajdy, bez kolorów motywu.
  await page.locator('label:has([data-fk="print-color-bw"])').click();
  await page.evaluate(() => (window.print = () => {}));
  await page.click('[data-fk="print-slides"]');
  await expect(page.locator("#print-root .print-slide")).toHaveCount(5);
  await expect(page.locator("#print-root .print-bw .slide").nth(1)).toHaveCSS("background-color", "rgb(255, 255, 255)");
  expect(problems).toEqual([]);
});

test("motywy: gotowe są czytelne, własny motyw z poprawką kontrastu, motyw na start i usuwanie", async ({ page }) => {
  const problems = await openApp(page);

  // Logika: każdy gotowy motyw przechodzi próby kontrastu; własny z kolorów gotowego też.
  const logic = await page.evaluate(() => {
    type Base = Record<"bg" | "ink" | "accent" | "highlight" | "cover", string>;
    type Theme = { id: string; colors: Record<string, string> };
    const NP = (
      window as unknown as {
        NP: {
          THEMES: Theme[];
          contrastProblems: (c: Record<string, string>) => string[];
          baseOf: (t: Theme) => Base;
          ownThemeProblems: (b: Base) => { key: string }[];
          proposeFix: (b: Base) => Base;
          reviveOwnThemes: (raw: unknown) => unknown[];
          findSheetStyle: (id: string) => { id: string };
          gridRowsFor: (type: string, st: { id: string }) => number;
        };
      }
    ).NP;
    const builtIn = NP.THEMES.map((t) => [t.id, NP.contrastProblems(t.colors)] as const);
    const derived = NP.THEMES.map((t) => [t.id, NP.ownThemeProblems(NP.baseOf(t)).length] as const);
    const weak = { bg: "#FFFFFF", ink: "#999999", accent: "#F2CF63", highlight: "#E9B44C", cover: "#777777" };
    const weakProblems = NP.ownThemeProblems(weak).map((p) => p.key);
    const fixed = NP.proposeFix(weak);
    return {
      builtIn,
      derived,
      weakProblems,
      fixedProblems: NP.ownThemeProblems(fixed).length,
      fixedKeepsBg: fixed.bg,
      revived: NP.reviveOwnThemes([
        { id: "wlasny-a", name: " Szkoła ", base: { bg: "fff", ink: "#111111", accent: "#1F3A6E", highlight: "#C9962B", cover: "#14213D" }, font: "serif", deco: "zle" },
        { id: "wlasny-a", name: "duplikat", base: weak },
        { id: "obcy", name: "bez prefiksu", base: weak },
        { id: "wlasny-b", name: "zly kolor", base: { ...weak, ink: "czarny" } },
      ]),
      legacy: NP.findSheetStyle("duzy").id,
      gridRows: NP.gridRowsFor("obliczeniowe", NP.findSheetStyle("kratka")),
    };
  });
  for (const [id, list] of logic.builtIn) expect(list, `motyw ${id}`).toEqual([]);
  for (const [id, n] of logic.derived) expect(n, `własny z kolorów ${id}`).toBe(0);
  expect(logic.weakProblems).toEqual(["ink", "accent", "cover"]);
  expect(logic.fixedProblems).toBe(0);
  expect(logic.fixedKeepsBg).toBe("#FFFFFF");
  expect(logic.revived).toEqual([{ id: "wlasny-a", name: "Szkoła", base: { bg: "#FFFFFF", ink: "#111111", accent: "#1F3A6E", highlight: "#C9962B", cover: "#14213D" }, font: "serif", deco: "stripe" }]);
  expect(logic.legacy).toBe("duzy-druk");
  expect(logic.gridRows).toBe(10);

  // Edytor: nieczytelny kolor przewodni blokuje zapis, propozycja poprawki go naprawia.
  await page.goto(`${APP}#/ustawienia`);
  await page.click('[data-fk="own-new"]');
  await expect(page.locator('[data-fk="own-name"]')).toBeFocused();
  await page.click('[data-fk="own-save"]');
  await expect(page.getByText("Nadaj motywowi nazwę")).toBeVisible();
  await page.fill('[data-fk="own-name"]', "Barwy szkoły");
  await page.fill('[data-fk="own-hex-accent"]', "#F2CF63");
  await expect(page.locator(".own-problems")).toContainText("Kolor przewodni ginie na tle");
  await expect(page.locator(".color-row.is-flagged")).toHaveCount(1);
  await page.click('[data-fk="own-save"]');
  await expect(page.locator(".own-list")).toHaveCount(0);
  await expect(page.locator("#sr-status")).toContainText("Motywu nie da się zapisać");
  await page.click('[data-fk="own-fix"]');
  await expect(page.locator(".own-problems")).toContainText("Kolory są czytelne.");
  await expect(page.locator('[data-fk="own-hex-accent"]')).not.toHaveValue("#F2CF63");
  await page.locator('label:has([data-fk="own-deco-band"])').click();
  await page.click('[data-fk="own-save"]');
  await expect(page.locator(".own-list li")).toHaveCount(1);
  await expect(page.locator(".own-list")).toContainText("Barwy szkoły");

  // Własny motyw jest na liście obok gotowych; jako motyw na start trafia do nowej prezentacji.
  const ownId = await page.evaluate(() => JSON.parse(localStorage.getItem("np.html.v1")!).settings.ownThemes[0].id);
  await page.locator(`label:has([data-fk="set-theme-${ownId}"])`).click();
  await expect(page.locator(".own-list")).toContainText("To Twój motyw na start");
  await page.goto(`${APP}#/prezentacje`);
  await page.click('[data-fk="new-doc"]');
  await page.fill('[data-fk="subject"]', "Historia");
  await page.fill('[data-fk="level"]', "klasa 5");
  await page.fill('[data-fk="topic"]', "Chrzest Polski");
  await page.fill('[data-fk="count"]', "3");
  await page.click('[data-fk="outline-submit"]');
  await page.click('[data-fk="write-slides"]');
  await expect(page.locator(".run")).toHaveCount(0);
  await expect(page.locator("article.card .slide").first()).toHaveAttribute("data-theme", ownId);
  await expect(page.locator("article.card .slide.deco-band").first()).toBeVisible();

  // Usunięcie motywu: pytanie w oknie, potem prezentacja wraca do domyślnego.
  await page.goto(`${APP}#/ustawienia`);
  await page.click(`[data-fk="own-del-${ownId}"]`);
  await expect(page.locator("dialog")).toContainText("Motywem na start znów będzie „Szałwia”");
  await page.locator("dialog").getByRole("button", { name: "Tak, usuń" }).click();
  await expect(page.locator(".own-list")).toHaveCount(0);
  await expect(page.locator('[data-fk="set-theme-szalwia"]')).toBeChecked();
  expect(problems).toEqual([]);
});

test("style wydruku klasówki: styl na start z Ustawień, inny przy klasówce, kratka i ramki", async ({ page }) => {
  const problems = await openApp(page);
  await page.goto(`${APP}#/ustawienia`);
  await page.locator('label:has([data-fk="set-sheet-duzy-druk"])').click();
  await page.goto(`${APP}#/`);
  await page.click('[data-fk="new-exam"]');
  await fillExamForm(page);
  await page.click('[data-fk="plan-submit"]');
  await page.click('[data-fk="write-tasks"]');
  await expect(page.locator(".run")).toHaveCount(0);
  while (await page.getByRole("button", { name: "Akceptuj" }).count()) await page.getByRole("button", { name: "Akceptuj" }).first().click();
  await page.click('[data-fk="to-print"]');

  // Styl na start: duży druk 16 pt.
  const sheet = page.locator("#paper-preview .sheet-student");
  await expect(sheet).toHaveAttribute("data-style", "duzy-druk");
  await expect(page.locator('[data-fk="print-style-duzy-druk"]')).toBeChecked();
  expect(parseFloat(await sheet.evaluate((el) => getComputedStyle(el).fontSize))).toBeCloseTo((16 * 4) / 3, 2);

  // W kratkę: zamiast linii kratka przy zadaniach otwartych.
  await page.locator('label:has([data-fk="print-style-kratka"])').click();
  await expect(sheet).toHaveAttribute("data-style", "kratka");
  await expect(sheet.locator(".answer-grid").first()).toBeVisible();
  await expect(sheet.locator(".answer-lines")).toHaveCount(0);

  // Z ramkami: każde zadanie w ramce, z numerem i polem na punkty.
  await page.locator('label:has([data-fk="print-style-ramki"])').click();
  await expect(sheet.locator(".frame-head").first()).toContainText("Zadanie 1.");
  await expect(sheet.locator(".score-box").first()).toContainText("/ 1 pkt");
  // Klucz wygląda zawsze tak samo.
  await expect(page.locator("#paper-preview .sheet-key")).not.toHaveAttribute("data-style", /.+/);

  // Wybór przy klasówce zostaje po odświeżeniu; Ustawienia się nie zmieniły.
  await page.reload();
  await expect(page.locator("#paper-preview .sheet-student")).toHaveAttribute("data-style", "ramki");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("np.html.v1")!).settings.sheetStyle)).toBe("duzy-druk");
  expect(problems).toEqual([]);
});

test("klucz zapamiętany tylko na życzenie; kopia zapasowa nie zawiera klucza", async ({ page }) => {
  await openApp(page);
  await setKey(page, true);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain(KEY);
  const download = page.waitForEvent("download");
  await page.click('[data-fk="backup-save"]');
  const file = await (await download).path();
  const backup = readFileSync(file, "utf8");
  expect(backup).toContain('"settings"');
  expect(backup).not.toContain("sk-");
  await page.click('[data-fk="key-clear"]');
  const after = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
  expect(after).not.toContain(KEY);
  await expect(page.locator("#mode-badge")).toContainText("Tryb próbny");
});

test("kolory: każda para tekst–tło ma kontrast WCAG w motywie jasnym, kremowym i ciemnym", async ({ page }) => {
  await openApp(page);
  for (const theme of ["light", "cream", "dark"]) {
    const failures = await page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgb = (css: string) => {
        const probe = document.createElement("div");
        probe.style.color = css;
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const lum = (c: number[]) => {
        const [r, g, b] = c.map((v) => {
          const s = v / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a: string, b: string) => {
        const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p);
        return (x + 0.05) / (y + 0.05);
      };
      const tint = (v: string, p = 9) => `color-mix(in oklab, var(${v}) ${p}%, var(--surface))`;
      const pairs: [string, string, number][] = [
        ["var(--text)", "var(--bg)", 4.5],
        ["var(--text)", "var(--surface)", 4.5],
        ["var(--text)", "var(--surface-2)", 4.5],
        ["var(--muted)", "var(--bg)", 4.5],
        ["var(--muted)", "var(--surface)", 4.5],
        ["var(--muted)", "var(--surface-2)", 4.5],
        ["var(--accent-text)", "var(--surface)", 4.5],
        ["var(--on-accent)", "var(--accent)", 4.5],
        ["var(--on-danger)", "var(--danger)", 4.5],
        ["var(--danger)", "var(--surface)", 4.5],
        ["var(--danger)", tint("--danger"), 4.5],
        ["var(--warn)", tint("--warn"), 4.5],
        ["var(--ok)", tint("--ok"), 4.5],
        ["var(--ai)", "var(--surface)", 4.5],
        ["var(--text)", tint("--warn"), 4.5],
        ["var(--text)", tint("--danger"), 4.5],
        ["var(--border-strong)", "var(--surface)", 3],
        ["var(--focus)", "var(--bg)", 3],
        ["var(--focus)", "var(--surface)", 3],
      ];
      return pairs.map(([a, b, min]) => ({ a, b, min, r: Math.round(ratio(a, b) * 100) / 100 })).filter((x) => x.r < x.min);
    }, theme);
    expect(failures, `motyw ${theme}`).toEqual([]);
  }
});

test("logika bez AI: strażnik, klucz, skala ocen, strumień SSE, dane osobowe", async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const NP = (window as unknown as { NP: Record<string, (...a: unknown[]) => unknown> }).NP;
    const parse = NP.parseSSE as (b: string) => [Json[], string];
    const [ev1, rest] = parse('data: {"type":"a"}\n\ndata: {"type":"b"');
    const [ev2] = parse(rest + "}\r\n\r\n");
    return {
      eq: (NP.expectedFromQuestion("Rozwiąż równanie: 3x − 5 = 10.") as { value: number }).value,
      paren: (NP.expectedFromQuestion("Oblicz: 2(3 + 4) · 5") as { value: number }).value,
      none: NP.expectedFromQuestion("Wyjaśnij, czym jest fotosynteza."),
      key: (NP.keyNumber("x = −3/4") as { value: number }).value,
      dup: NP.checkTask({ type: "zamkniete", content: "Ile to 2 + 2?", options: ["4", "4", "5", "6"], answer: "A" }),
      wrongLetter: NP.checkTask({ type: "zamkniete", content: "Ile to 2 + 2?", options: ["3", "4", "5", "6"], answer: "A" }),
      rounded: NP.checkTask({ type: "obliczeniowe", content: "Oblicz: 1 : 3", answer: "0,33" }),
      // Sam ułamek w treści to nie rachunek (wcześniej strażnik fałszywie liczył 1/4 = 0,25).
      fraction: NP.checkTask({ type: "zamkniete", content: "Jaki jest najmniejszy wspólny mianownik ułamków 1/4 i 1/6?", options: ["10", "12", "24", "6"], answer: "B" }),
      fractionSum: (NP.expectedFromQuestion("Ile wynosi 1/4 + 1/6?") as { value: number }).value,
      grades: (NP.gradeTable([{ label: "1", from: 0 }, { label: "2", from: 30 }, { label: "3", from: 50 }], 20) as { min: number }[]).map((g) => g.min),
      sse: [ev1.map((e) => e.type), ev2.map((e) => e.type)],
      pii: NP.piiWarnings("Uczeń 02070803628, mail jan@szkola.pl"),
      clean: NP.piiWarnings("Oblicz 12 · 5 + 3"),
      stream: NP.visibleStream("Pierwsze zdanie. Drugie w trak"),
      plural: [1, 2, 5, 12, 22].map((n) => NP.plural(n, "zadanie", "zadania", "zadań")),
    };
  });
  expect(r.eq).toBe(5);
  expect(r.paren).toBe(70);
  expect(r.none).toBeNull();
  expect(r.key).toBe(-0.75);
  expect(JSON.stringify(r.dup)).toContain("Odpowiedzi A i B są takie same");
  expect(JSON.stringify(r.wrongLetter)).toContain("Klucz wskazuje A (3), a 2 + 2 = 4");
  expect(JSON.stringify(r.rounded)).toContain('"status":"ok"');
  expect(r.fraction).toEqual([]);
  expect(r.fractionSum).toBeCloseTo(5 / 12);
  expect(r.grades).toEqual([0, 6, 10]);
  expect(r.sse).toEqual([["a"], ["b"]]);
  expect(r.pii).toEqual(["11-cyfrowy numer (to może być PESEL)", "adres e-mail"]);
  expect(r.clean).toEqual([]);
  expect(r.stream).toBe("Pierwsze zdanie. ");
  expect(r.plural).toEqual(["zadanie", "zadania", "zadań", "zadań", "zadania"]);
});

test("wąski ekran: jedna kolumna, menu nad treścią, bez przewijania w bok", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await openApp(page);
  await page.click('[data-fk="new-exam"]');
  await fillExamForm(page);
  await page.click('[data-fk="plan-submit"]');
  await page.click('[data-fk="write-tasks"]');
  await expect(page.locator(".run")).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
