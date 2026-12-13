// Połączenie z AI. Dwa tryby z tym samym zestawem funkcji (obiekt `ai` na dole):
// - OpenAI: zapytania prosto z przeglądarki do https://api.openai.com/v1/responses, kluczem nauczyciela;
// - próbny: udawane AI bez klucza i bez kosztów, żeby dało się obejrzeć całą aplikację.
//
// AI tylko proponuje. Żadna funkcja tutaj nie akceptuje ani nie odrzuca niczego za nauczyciela.

class AppError extends Error {
  /**
   * @param {string} message komunikat dla nauczyciela, po polsku
   * @param {object} o retryable: warto spróbować ponownie automatycznie; fatal: nie ma sensu pisać
   *   kolejnych zadań (zły klucz, brak środków); settings: pokaż przycisk do Ustawień.
   */
  constructor(message, o = {}) {
    super(message);
    this.retryable = !!o.retryable;
    this.fatal = !!o.fatal;
    this.settings = !!o.settings;
    this.status = o.status || 0;
    this.code = o.code || "";
  }
}

const isAbort = (e) => e && (e.name === "AbortError" || e.code === "aborted");

/** Odpowiedź OpenAI z błędem → komunikat po polsku i decyzja, czy ponawiać. */
function mapError(status, err = {}) {
  const code = String(err.code || err.type || "");
  const o = { status, code };
  if (status === 401) {
    return new AppError("Klucz API nie działa: mógł zostać skopiowany ze spacją albo usunięty. Sprawdź go w Ustawieniach.", { ...o, fatal: true, settings: true });
  }
  if (status === 403) {
    return new AppError("OpenAI nie obsługuje zapytań z tego regionu albo ten klucz nie ma uprawnień do tego modelu.", { ...o, fatal: true, settings: true });
  }
  if (status === 404 || code === "model_not_found") {
    return new AppError(`Model „${currentModel().id}” nie jest dostępny na Twoim koncie OpenAI. Wybierz inny w Ustawieniach.`, { ...o, fatal: true, settings: true });
  }
  if (status === 429) {
    if (/insufficient_quota|credit_balance|spend_limit|billing/.test(code)) {
      return new AppError("Na koncie OpenAI skończyły się środki albo limit budżetu. Ponawianie nie pomoże: doładuj konto lub podnieś limit w panelu OpenAI.", { ...o, fatal: true });
    }
    return new AppError("Za dużo zapytań naraz.", { ...o, retryable: true });
  }
  if (status >= 500) return new AppError("Serwery OpenAI są przeciążone.", { ...o, retryable: true });
  if (status === 400) {
    const detail = err.message ? ` (${String(err.message).slice(0, 200)})` : "";
    return new AppError(`OpenAI odrzuciło zapytanie${detail}. To błąd aplikacji, nie Twój; Twoje dane są zapisane.`, { ...o, fatal: true });
  }
  return new AppError(`OpenAI zwróciło błąd ${status}. Spróbuj ponownie za chwilę.`, o);
}

/** Odstęp przed kolejną próbą: rośnie wykładniczo, z losowym rozrzutem; Retry-After jako minimum. */
function backoffMs(attempt, retryAfter) {
  const base = CONFIG.retryBaseMs * 2 ** (attempt - 1);
  const jitter = Math.random() * CONFIG.retryBaseMs * 0.3;
  const min = Number(retryAfter) > 0 ? Number(retryAfter) * 1000 : 0;
  return Math.min(Math.max(base + jitter, min), 30000);
}

/**
 * Wysyła zapytanie do OpenAI i zwraca odpowiedź (Response) z kodem 2xx.
 * Przy przeciążeniu ponawia najwyżej CONFIG.attempts razy; onStatus dostaje „Ponawiam za 2 s…”.
 */
async function openaiRequest(path, { method = "POST", body, signal, onStatus } = {}) {
  const key = keyStore.get();
  if (!key) throw new AppError("Brak klucza API. Dodaj go w Ustawieniach albo pracuj w trybie próbnym.", { fatal: true, settings: true });
  let attempt = 1;
  let droppedReasoning = false;
  for (;;) {
    let res;
    try {
      res = await fetch(CONFIG.endpoint + path, {
        method,
        headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal,
      });
    } catch (e) {
      if (isAbort(e) || signal?.aborted) throw new DOMException("Przerwano", "AbortError");
      throw new AppError("Brak połączenia z OpenAI. Sprawdź internet i spróbuj ponownie. (Jeśli plik jest otwarty prosto z dysku, a błąd się powtarza, otwórz go przez stronę www.)", { code: "network" });
    }
    if (res.ok) return res;
    const err = (await res.json().catch(() => ({}))).error || {};
    // Niektóre modele nie przyjmują ustawienia „reasoning”. Wtedy raz próbujemy bez niego.
    if (res.status === 400 && body?.reasoning && !droppedReasoning && /reasoning/i.test(`${err.param} ${err.message}`)) {
      delete body.reasoning;
      droppedReasoning = true;
      continue;
    }
    const e = mapError(res.status, err);
    if (e.retryable && attempt < CONFIG.attempts) {
      const wait = backoffMs(attempt, res.headers.get("retry-after"));
      onStatus?.(`${e.message} Ponawiam za ${Math.ceil(wait / 1000)} s…`);
      attempt++;
      await sleep(wait, signal);
      continue;
    }
    throw e;
  }
}

/** Z pełnej odpowiedzi Responses API wyciąga tekst (albo odmowę) i sprawdza, czy nie jest ucięta. */
function extractText(data) {
  if (data.status === "incomplete") {
    const why = data.incomplete_details?.reason;
    throw new AppError(
      why === "max_output_tokens"
        ? "Odpowiedź została ucięta, bo była za długa. Spróbuj z mniejszą liczbą zadań lub slajdów."
        : "Odpowiedź AI jest niepełna. Spróbuj ponownie.",
      { code: "incomplete" },
    );
  }
  if (data.status === "failed") {
    throw new AppError(`AI nie dokończyło odpowiedzi${data.error?.message ? `: ${data.error.message}` : ""}. Spróbuj ponownie.`);
  }
  const parts = (data.output || []).filter((o) => o.type === "message").flatMap((o) => o.content || []);
  const refusal = parts.find((c) => c.type === "refusal");
  if (refusal) throw new AppError(`AI odmówiło przygotowania tej treści: ${refusal.refusal}`, { code: "refusal" });
  const texts = parts.filter((c) => c.type === "output_text");
  if (!texts.length && typeof data.output_text === "string") return { text: data.output_text, annotations: [] };
  if (!texts.length) throw new AppError("AI zwróciło pustą odpowiedź. Spróbuj ponownie.", { code: "empty" });
  return {
    text: texts.map((c) => c.text).join(""),
    annotations: texts.flatMap((c) => c.annotations || []),
  };
}

/** Jedno wywołanie z odpowiedzią w ustalonym formacie (JSON Schema, tryb ścisły). */
async function openaiJSON({ name, schema, instructions, input, signal, onStatus }) {
  const model = currentModel();
  const body = {
    model: model.id,
    instructions,
    input,
    text: { format: { type: "json_schema", name, strict: true, schema } },
    max_output_tokens: CONFIG.maxOutputTokens,
    store: false,
  };
  if (model.effort) body.reasoning = { effort: model.effort };
  // Niepoprawny JSON zdarza się rzadko (np. ucięcie); wtedy jedna cicha powtórka.
  for (let round = 1; ; round++) {
    const res = await openaiRequest("/responses", { body: { ...body }, signal, onStatus });
    const data = await res.json();
    const cost = trackUsage(model, data.usage);
    const { text } = extractText(data);
    try {
      return { value: JSON.parse(text), cost };
    } catch {
      if (round >= 2) throw new AppError("AI zwróciło niepełną odpowiedź. Spróbuj ponownie.", { code: "json" });
    }
  }
}

/**
 * Dzieli strumień SSE na zdarzenia. Zwraca [zdarzenia, reszta bufora].
 * Zdarzenia rozdziela pusta linia; treść jest w liniach „data: …”.
 */
function parseSSE(buffer) {
  const events = [];
  const norm = buffer.replace(/\r\n/g, "\n");
  const chunks = norm.split("\n\n");
  const rest = chunks.pop();
  for (const chunk of chunks) {
    const data = chunk
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).replace(/^ /, ""))
      .join("\n");
    if (!data || data === "[DONE]") continue;
    try {
      events.push(JSON.parse(data));
    } catch {
      /* niepełny lub obcy kawałek: pomijamy */
    }
  }
  return [events, rest];
}

/** Zwykły tekst wyświetlany na bieżąco (research). onDelta dostaje kolejne kawałki tekstu. */
async function openaiStream({ instructions, input, tools, signal, onDelta, onStatus }) {
  const model = currentModel();
  const body = { model: model.id, instructions, input, max_output_tokens: CONFIG.maxOutputTokens, store: false, stream: true };
  if (model.effort) body.reasoning = { effort: model.effort };
  if (tools) body.tools = tools;
  const res = await openaiRequest("/responses", { body, signal, onStatus });
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  let final = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const [events, rest] = parseSSE(buf + value);
    buf = rest;
    for (const ev of events) {
      if (ev.type === "response.output_text.delta") onDelta(ev.delta || "");
      else if (ev.type === "response.completed" || ev.type === "response.incomplete") final = ev.response;
      else if (ev.type === "response.failed") final = ev.response || { status: "failed" };
      else if (ev.type === "error") throw new AppError(`Błąd OpenAI w trakcie odpowiedzi: ${ev.message || ev.error?.message || "nieznany"}.`);
    }
  }
  if (!final) throw new AppError("Połączenie przerwało się przed końcem odpowiedzi. Spróbuj ponownie.", { code: "network" });
  const searches = (final.output || []).filter((o) => o.type === "web_search_call").length;
  const cost = trackUsage(model, final.usage, searches * CONFIG.webSearchUSD);
  return { ...extractText(final), cost, searches };
}

/** Sprawdza klucz: lista modeli z konta. Zwraca { ok, hasModel }. */
async function checkKey(signal) {
  const res = await openaiRequest("/models", { method: "GET", signal });
  const data = await res.json();
  const ids = (data.data || []).map((m) => m.id);
  return { ok: true, hasModel: ids.includes(currentModel().id), count: ids.length };
}

// ---------------------------------------------------------------------------------------------
// Schematy odpowiedzi (Structured Outputs). Zasady trybu ścisłego: obiekt na górze,
// additionalProperties: false, każde pole w required, pola opcjonalne dopuszczają null.

const nullableString = { type: ["string", "null"] };

const SCHEMAS = {
  plan: {
    type: "object",
    additionalProperties: false,
    required: ["title", "items"],
    properties: {
      title: { type: "string" },
      items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "skill", "points"],
          properties: {
            type: { type: "string", enum: Object.keys(TASK_TYPES) },
            skill: { type: "string" },
            points: { type: "integer" },
          },
        },
      },
    },
  },
  task: {
    type: "object",
    additionalProperties: false,
    required: ["type", "content", "options", "answer", "solution", "points", "skill", "check_note"],
    properties: {
      type: { type: "string", enum: Object.keys(TASK_TYPES) },
      content: { type: "string" },
      options: { anyOf: [{ type: "array", items: { type: "string" } }, { type: "null" }] },
      answer: { type: "string" },
      solution: { type: "string" },
      points: { type: "integer" },
      skill: { type: "string" },
      check_note: nullableString,
    },
  },
  outline: {
    type: "object",
    additionalProperties: false,
    required: ["title", "items"],
    properties: {
      title: { type: "string" },
      items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "goal"],
          properties: { title: { type: "string" }, goal: { type: "string" } },
        },
      },
    },
  },
  slide: {
    type: "object",
    additionalProperties: false,
    required: ["title", "bullets", "notes", "check_note"],
    properties: {
      title: { type: "string" },
      bullets: { type: "array", items: { type: "string" } },
      notes: { type: "string" },
      check_note: nullableString,
    },
  },
};

// ---------------------------------------------------------------------------------------------
// Instrukcje i prompty. Stały początek (instrukcje) sprzyja pamięci podręcznej OpenAI: taniej.

const BASE_RULES = [
  "Jesteś asystentem polskiego nauczyciela. Przygotowujesz PROPOZYCJE; nauczyciel każdą akceptuje, poprawia albo odrzuca.",
  "Pisz po polsku, poprawnie, krótkimi zdaniami, w stronie czynnej.",
  "Trzymaj się realiów polskiej szkoły i podstawy programowej. Nie wymyślaj numerów wymagań, jeśli ich nie znasz.",
  "Nie pisz o konkretnych uczniach i nie proś o ich dane.",
  "Gdy czegoś nie jesteś pewien (fakt, data, wynik), napisz to w polu check_note jednym krótkim zdaniem. Gdy wszystko jest pewne, daj null.",
].join("\n");

function profileText() {
  const s = state.settings;
  return [
    s.subject && `Przedmiot nauczyciela: ${s.subject}.`,
    s.level && `Poziom / klasa: ${s.level}.`,
    `Styl: ${STYLES[s.style] || STYLES.przystepny}.`,
    s.notes && `Stałe wskazówki nauczyciela: ${s.notes}`,
  ]
    .filter(Boolean)
    .join("\n");
}

const EXAM_RULES = [
  BASE_RULES,
  "Typy zadań: zamkniete (dokładnie 4 odpowiedzi w options, answer to sama litera A–D), prawda-falsz (answer: Prawda albo Fałsz),",
  "uzupelnianie (luka jako ________), otwarte (answer: wzorcowa odpowiedź), obliczeniowe (answer kończy się jedną liczbą wyniku).",
  "Dla typów innych niż zamkniete options = null.",
  "Polecenia w stylu CKE: Oblicz, Uzasadnij, Wyjaśnij, Oceń, Wykaż. Bez podchwytliwych sformułowań.",
  "solution: krótkie rozwiązanie albo kryteria przyznawania punktów. skill: co dokładnie sprawdza zadanie (jedno zdanie).",
].join("\n");

function examContext(exam) {
  const f = exam.form;
  return [
    profileText(),
    `Przedmiot klasówki: ${f.subject}. Klasa / poziom: ${f.level}.`,
    `Temat: ${f.topic}.`,
    f.requirement && `Wymaganie z podstawy programowej (wg nauczyciela): ${f.requirement}.`,
    `Trudność: ${DIFFICULTIES[f.difficulty] || "mieszana"}.`,
    f.minutes && `Czas pisania: ${f.minutes} min.`,
    f.goals && `Cele nauczyciela i spodziewane błędy uczniów: ${f.goals}`,
    f.hints && `Dodatkowe wskazówki: ${f.hints}`,
    f.source && `Materiał źródłowy od nauczyciela (opieraj się na nim):\n"""\n${f.source.slice(0, CONFIG.maxSourceChars)}\n"""`,
  ]
    .filter(Boolean)
    .join("\n");
}

function planPrompt(exam) {
  const f = exam.form;
  const types = f.types.map((t) => TASK_TYPES[t]?.label || t).join(", ");
  return `${examContext(exam)}\n\nZaproponuj plan klasówki: dokładnie ${f.count} zadań, typy wybrane przez nauczyciela: ${types}. Dla każdego zadania podaj typ, co sprawdza i liczbę punktów. Zadania mają sprawdzać różne umiejętności. Tytuł klasówki krótki.`;
}

function taskPrompt(exam, slot, index, regen) {
  const others = exam.plan
    .filter((p) => p.id !== slot.id)
    .map((p) => `- ${p.skill}`)
    .join("\n");
  let text = `${examContext(exam)}\n\nNapisz zadanie nr ${index + 1} z ${exam.plan.length}.\nTyp: ${slot.type}. Punkty: ${slot.points}.\nCo ma sprawdzać: ${slot.skill}.\nInne zadania w tej klasówce (nie powtarzaj ich):\n${others || "- brak"}`;
  if (regen) {
    text += `\n\nPoprzednia wersja tego zadania:\n${JSON.stringify(regen.previous)}\nNauczyciel prosi o nową wersję. Powód: ${regen.reason || "nie podał"}.`;
  }
  return text;
}

const PRES_RULES = [
  BASE_RULES,
  "Slajd: krótki tytuł, 3–5 punktów po najwyżej 12 słów, bez akapitów. notes: co nauczyciel mówi przy slajdzie (2–4 zdania).",
].join("\n");

function presContext(p) {
  const f = p.form;
  return [
    profileText(),
    `Prezentacja na lekcję. Przedmiot: ${f.subject}. Klasa / poziom: ${f.level}.`,
    `Temat: ${f.topic}.`,
    f.goal && `Cel lekcji: ${f.goal}`,
    f.hints && `Dodatkowe wskazówki: ${f.hints}`,
    f.source && `Materiał źródłowy od nauczyciela:\n"""\n${f.source.slice(0, CONFIG.maxSourceChars)}\n"""`,
  ]
    .filter(Boolean)
    .join("\n");
}

function outlinePrompt(p) {
  return `${presContext(p)}\n\nZaproponuj konspekt: dokładnie ${p.form.count} punktów, każdy to jeden slajd. Dla każdego podaj tytuł i cel slajdu (jedno zdanie). Pierwszy punkt wprowadza temat, ostatni podsumowuje.`;
}

function slidePrompt(p, item, index, regen) {
  const list = p.outline.map((o, i) => `${i + 1}. ${o.title}`).join("\n");
  let text = `${presContext(p)}\n\nKonspekt całej prezentacji:\n${list}\n\nNapisz slajd nr ${index + 1}: „${item.title}”. Cel slajdu: ${item.goal}.`;
  if (regen) text += `\n\nPoprzednia wersja:\n${JSON.stringify(regen.previous)}\nNauczyciel prosi o nową wersję. Powód: ${regen.reason || "nie podał"}.`;
  return text;
}

const RESEARCH_RULES = [
  BASE_RULES,
  "Piszesz streszczenie dla nauczyciela: 3–6 akapitów oddzielonych pustą linią. Bez nagłówków, list i formatowania Markdown.",
  "Każdy akapit to jedna myśl. Nie zmyślaj źródeł, cytatów ani liczb.",
].join("\n");

function researchPrompt(r) {
  const f = r.form;
  const who = f.audience === "uczniowie" ? `Język dostosuj do uczniów (${f.level || "poziom nieokreślony"}).` : "Język dla nauczyciela.";
  if (f.mode === "paste") {
    return `${profileText()}\n\nPytanie nauczyciela: ${f.question}\n${who}\nOdpowiedz WYŁĄCZNIE na podstawie tekstu poniżej. Czego w nim nie ma, tego nie dopisuj; jeśli tekst nie odpowiada na pytanie, napisz to wprost.\n"""\n${f.source.slice(0, CONFIG.maxSourceChars)}\n"""`;
  }
  if (f.mode === "web") {
    return `${profileText()}\n\nPytanie nauczyciela: ${f.question}\n${who}\nWyszukaj w internecie wiarygodne źródła (najlepiej instytucje, uczelnie, encyklopedie) i streść je.`;
  }
  return `${profileText()}\n\nPytanie nauczyciela: ${f.question}\n${who}\nPiszesz z własnej wiedzy, bez źródeł: nauczyciel sprawdzi każdy fakt. Unikaj szczegółowych liczb i dat, których nie jesteś pewien.`;
}

// ---------------------------------------------------------------------------------------------
// Tryb próbny: udawane AI. Te same odpowiedzi co OpenAI (te same pola), bez sieci i bez kosztów.

const demo = {
  async wait(signal, ms = 350 + Math.random() * 450) {
    await sleep(ms, signal);
  },
  plan(exam) {
    const f = exam.form;
    const types = f.types.length ? f.types : ["zamkniete", "otwarte"];
    const skills = {
      zamkniete: [`rozumienie podstawowych pojęć tematu „${f.topic}”`, `rozpoznawanie częstego błędu w temacie „${f.topic}”`],
      "prawda-falsz": [`odróżnianie prawdziwych i fałszywych stwierdzeń o „${f.topic}”`, "łączenie tematu z wcześniejszym materiałem"],
      uzupelnianie: ["znajomość kluczowych pojęć", "precyzję słownictwa"],
      otwarte: ["uzasadnianie własnymi słowami", `zastosowanie wiedzy o „${f.topic}” w typowej sytuacji`],
      obliczeniowe: ["sprawność rachunkową", "rozwiązywanie równań liniowych"],
    };
    return {
      title: `Klasówka: ${f.topic}`,
      items: Array.from({ length: f.count }, (_, i) => {
        const type = types[i % types.length];
        const list = skills[type];
        return { type, skill: list[Math.floor(i / types.length) % list.length], points: TASK_TYPES[type].points };
      }),
    };
  },
  task(exam, slot, index, regen) {
    const topic = exam.form.topic;
    const n = index + 1 + (regen ? 7 : 0);
    const note = regen ? `Nowa wersja po Twojej uwadze: „${regen.reason || "bez powodu"}”. Tryb próbny: treść jest przykładowa.` : null;
    const base = { type: slot.type, points: slot.points, skill: slot.skill, check_note: note };
    switch (slot.type) {
      case "zamkniete": {
        const correct = n % 4;
        const opts = ["Zdanie częściowo prawdziwe", "Pojęcie z innego działu", "Częsty błąd uczniów"];
        opts.splice(correct, 0, `Poprawna definicja pojęcia „${topic}”`);
        const stems = [`Które zdanie najlepiej opisuje zagadnienie „${topic}”?`, `Który opis zagadnienia „${topic}” jest poprawny?`, `Wskaż zdanie prawdziwe o zagadnieniu „${topic}”.`];
        return { ...base, content: stems[index % stems.length], options: opts, answer: LETTERS[correct], solution: `Poprawna jest odpowiedź ${LETTERS[correct]}: zawiera definicję.` };
      }
      case "prawda-falsz":
        return index % 2
          ? { ...base, options: null, content: `Prawda czy fałsz: zagadnienie „${topic}” można pokazać na przykładzie z życia codziennego.`, answer: "Prawda", solution: "Przykłady z życia ułatwiają zrozumienie tematu." }
          : { ...base, options: null, content: `Prawda czy fałsz: „${topic}” dotyczy wyłącznie sytuacji szczególnych.`, answer: "Fałsz", solution: "Zagadnienie ma zastosowanie ogólne." };
      case "uzupelnianie":
        return { ...base, options: null, content: `Uzupełnij zdanie: Najważniejszą cechą zagadnienia „${topic}” jest ________.`, answer: "(wpisz oczekiwaną odpowiedź)", solution: "Tryb próbny nie zna klucza: wpisz go sam.", check_note: "Tryb próbny: uzupełnij klucz." };
      case "otwarte":
        return { ...base, options: null, content: `Wyjaśnij własnymi słowami, czym jest „${topic}”, i podaj przykład z życia codziennego.`, answer: "Poprawna definicja i trafny, samodzielny przykład.", solution: `${slot.points} pkt: definicja (1 pkt), przykład (1 pkt), poprawne uzasadnienie (1 pkt).` };
      default: {
        // Prawdziwy rachunek, żeby strażnik klucza miał co liczyć także w trybie próbnym.
        const a = (n % 7) + 2;
        const b = (n % 5) + 3;
        const c = (n % 9) + 1;
        const eq = n % 2 === 0;
        return {
          ...base,
          options: null,
          content: eq ? `Rozwiąż równanie: ${a}x + ${c} = ${a * b + c}.` : `Oblicz: ${a * 4} · ${b} + ${c}.`,
          answer: eq ? `x = ${b}` : String(a * 4 * b + c),
          solution: eq ? `${a}x = ${a * b}, więc x = ${b}.` : `${a * 4} · ${b} = ${a * 4 * b}; ${a * 4 * b} + ${c} = ${a * 4 * b + c}.`,
        };
      }
    }
  },
  outline(p) {
    const t = p.form.topic;
    const pool = [
      [`Czym jest ${t}?`, "Wprowadzić temat i pobudzić ciekawość."],
      ["Najważniejsze pojęcia", "Nazwać i objaśnić kluczowe pojęcia."],
      ["Przykład z życia", "Pokazać temat w znanej uczniom sytuacji."],
      ["Jak to działa krok po kroku", "Rozłożyć zjawisko lub metodę na etapy."],
      ["Częste błędy", "Uprzedzić typowe nieporozumienia."],
      ["Ćwiczenie dla klasy", "Sprawdzić zrozumienie krótkim zadaniem."],
      ["Ciekawostka", "Utrwalić temat czymś zaskakującym."],
      ["Podsumowanie", "Zebrać najważniejsze wnioski."],
    ];
    const n = p.form.count;
    const items = [];
    for (let i = 0; i < n; i++) {
      const [title, goal] = i === n - 1 ? pool[7] : pool[i % 7];
      items.push({ title, goal });
    }
    return { title: t, items };
  },
  slide(p, item, index, regen) {
    return {
      title: item.title,
      bullets: [
        `Najważniejsza myśl slajdu „${item.title}”`,
        `Przykład związany z tematem „${p.form.topic}”`,
        "Pytanie do klasy",
        ...(regen ? ["Nowa wersja po Twojej uwadze"] : []),
      ],
      notes: `Tryb próbny: przykładowe notatki. Cel slajdu: ${item.goal}`,
      check_note: index === 1 ? "Tryb próbny: sprawdź, czy przykład pasuje do Twojej klasy." : null,
    };
  },
  research(r) {
    const q = r.form.question;
    const paras = [
      `To jest tryb próbny, więc ten tekst nie odpowiada naprawdę na pytanie „${q}”. Pokazuje tylko, jak wygląda streszczenie: kilka akapitów, z których każdy możesz przyjąć, poprawić albo odrzucić.`,
      "Po dodaniu klucza OpenAI w Ustawieniach AI napisze prawdziwe streszczenie. Gdy wybierzesz wyszukiwanie w internecie, przy akapitach pojawią się odnośniki do źródeł, a każde źródło oznaczysz jako sprawdzone.",
      "Gdy wkleisz własny tekst (np. fragment podręcznika), AI streści tylko ten tekst i niczego nie dopisze. To najbezpieczniejszy tryb, bo wiesz, skąd pochodzi każda informacja.",
      "Do notatki trafią tylko akapity, które zaakceptujesz, i tylko źródła, które oznaczysz jako sprawdzone.",
    ];
    const text = paras.join("\n\n");
    const annotations = [];
    if (r.form.mode === "web") {
      const at = text.indexOf("Po dodaniu");
      annotations.push({ type: "url_citation", url: "https://example.org/zrodlo-1", title: "Przykładowe źródło 1 (tryb próbny)", start_index: at, end_index: at + 10 });
      annotations.push({ type: "url_citation", url: "https://example.org/zrodlo-2", title: "Przykładowe źródło 2 (tryb próbny)", start_index: 5, end_index: 20 });
    }
    return { text, annotations };
  },
};

// ---------------------------------------------------------------------------------------------
// Jeden zestaw funkcji dla reszty aplikacji. Każda zwraca { value, cost }.

const ai = {
  async plan(exam, signal, onStatus) {
    if (aiMode() === "demo") {
      await demo.wait(signal);
      return { value: demo.plan(exam), cost: 0 };
    }
    return openaiJSON({ name: "plan_klasowki", schema: SCHEMAS.plan, instructions: EXAM_RULES, input: planPrompt(exam), signal, onStatus });
  },
  async task(exam, slot, index, signal, onStatus, regen) {
    if (aiMode() === "demo") {
      await demo.wait(signal);
      return { value: demo.task(exam, slot, index, regen), cost: 0 };
    }
    return openaiJSON({ name: "zadanie", schema: SCHEMAS.task, instructions: EXAM_RULES, input: taskPrompt(exam, slot, index, regen), signal, onStatus });
  },
  async outline(p, signal, onStatus) {
    if (aiMode() === "demo") {
      await demo.wait(signal);
      return { value: demo.outline(p), cost: 0 };
    }
    return openaiJSON({ name: "konspekt", schema: SCHEMAS.outline, instructions: PRES_RULES, input: outlinePrompt(p), signal, onStatus });
  },
  async slide(p, item, index, signal, onStatus, regen) {
    if (aiMode() === "demo") {
      await demo.wait(signal);
      return { value: demo.slide(p, item, index, regen), cost: 0 };
    }
    return openaiJSON({ name: "slajd", schema: SCHEMAS.slide, instructions: PRES_RULES, input: slidePrompt(p, item, index, regen), signal, onStatus });
  },
  /** Research: tekst na bieżąco przez onDelta. Zwraca { text, annotations, cost }. */
  async research(r, signal, onDelta, onStatus) {
    if (aiMode() === "demo") {
      const out = demo.research(r);
      for (const piece of out.text.match(/[^.!?]+[.!?]+\s*/g) || [out.text]) {
        await sleep(60, signal);
        onDelta(piece);
      }
      return { ...out, cost: 0, searches: 0 };
    }
    return openaiStream({
      instructions: RESEARCH_RULES,
      input: researchPrompt(r),
      tools: r.form.mode === "web" ? [{ type: "web_search" }] : undefined,
      signal,
      onDelta,
      onStatus,
    });
  },
};

/** Co dokładnie idzie do AI: pokazujemy to nauczycielowi w „Zobacz, co wysyłam do AI”. */
function promptPreview(instructions, input) {
  return `INSTRUKCJE:\n${instructions}\n\nZAPYTANIE:\n${input}`;
}

/** Szacunek kosztu przed generowaniem (z góry, zaokrąglony w górę). */
function estimateUSD(calls, inTokens = 1500, outTokens = 2000) {
  const m = currentModel();
  return (calls * (inTokens * m.inUSD + outTokens * m.outUSD)) / 1e6;
}
