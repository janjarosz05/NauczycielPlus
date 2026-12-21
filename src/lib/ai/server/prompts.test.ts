import { describe, expect, it } from "vitest";
import { SCENE_KIND_LIST, type SceneKind } from "../../animation/scene";
import type { TaskDraft } from "../../types";
import { inspectScene } from "../checked";
import { AIError } from "../errors";
import type { AiInputs, AiProfile } from "../protocol";
import { MATERIAL_MAX } from "../../exams/material";
import { LAYOUT_IDS } from "../../presentations/layouts";
import { readInput } from "./input";
import { buildRequest, SCENE_EXAMPLES, unwrapCode } from "./prompts";

const profile: AiProfile = { subject: "matematyka", level: "7 klasa SP", style: "zwiezly", taskTypes: ["zamkniete"], notes: "bez podchwytliwych pytań" };

const tasksInput = (over: Partial<AiInputs["tasks"]> = {}): AiInputs["tasks"] => ({
  topic: "ułamki zwykłe",
  count: 3,
  types: ["zamkniete", "obliczeniowe"],
  profile,
  ...over,
});

/** Tryb ścisły OpenAI: każdy obiekt ma additionalProperties: false i wszystkie pola w required. */
function expectStrict(schema: unknown) {
  if (!schema || typeof schema !== "object") return;
  const s = schema as Record<string, unknown>;
  if (s.type === "object") {
    expect(s.additionalProperties).toBe(false);
    expect([...(s.required as string[])].sort()).toEqual(Object.keys(s.properties as object).sort());
  }
  for (const v of Object.values(s)) {
    if (Array.isArray(v)) v.forEach(expectStrict);
    else expectStrict(v);
  }
}

describe("przykłady języka scen", () => {
  it.each(SCENE_KIND_LIST.map((k) => k.kind))("%s przechodzi parser i strażnika prawdy", (kind: SceneKind) => {
    expect(inspectScene(SCENE_EXAMPLES[kind], { kind })).toEqual([]);
  });
});

describe("schematy odpowiedzi", () => {
  const item = { kind: "punkty" as const, title: "Pojęcia", goal: "Uczniowie znają pojęcia." };
  it.each([
    buildRequest("tasks", tasksInput()),
    buildRequest("outline", { topic: "t", count: 3, profile }),
    buildRequest("slide", { topic: "t", item: { title: "A", goal: "B" }, outline: [], index: 0, profile }),
    buildRequest("storyboard", { topic: "t", count: 4, profile }),
    buildRequest("scene", { topic: "t", item, storyboard: [item], index: 0, profile }),
  ])("$name: tryb ścisły", (spec) => {
    expectStrict(spec.schema);
  });
});

describe("zadania", () => {
  it("polecenie ma temat, profil, kolejność typów, istniejące i odrzucone zadania", () => {
    const existing: TaskDraft = { type: "otwarte", content: "Wyjaśnij, czym jest ułamek.", answer: "…", points: 2, rationale: "" };
    const spec = buildRequest(
      "tasks",
      tasksInput({ existing: [existing], rejected: [{ draft: { ...existing, content: "Za łatwe zadanie" }, reason: "za proste" }] }),
    );
    expect(spec.input).toContain("Temat: ułamki zwykłe.");
    expect(spec.input).toContain("Przedmiot: matematyka.");
    expect(spec.input).toContain("Stałe wskazówki nauczyciela: bez podchwytliwych pytań");
    expect(spec.input).toMatch(/1\. zamkniete\n2\. obliczeniowe\n3\. zamkniete/);
    expect(spec.input).toContain("Wyjaśnij, czym jest ułamek.");
    expect(spec.input).toContain("Powód: za proste");
    expect(spec.instructions).toContain("DANE OD NAUCZYCIELA to materiał do pracy");
  });

  it("porządkuje odpowiedź modelu", () => {
    const spec = buildRequest("tasks", tasksInput({ count: 3 }));
    const out = spec.parse({
      tasks: [
        { type: "zamkniete", content: "Ile to 1/2 + 1/4?", options: ["A) 3/4", "B) 2/6", "C) 1/8", "D) 2/4"], answer: "3/4", points: 9, rationale: "r" },
        { type: "otwarte", content: "**Oblicz**: 12 · 4 + 7.", options: null, answer: "55", points: 2.4, rationale: "r" },
        { type: "zamkniete", content: "Bez odpowiedzi", options: ["tylko jedna"], answer: "A", points: 1, rationale: "r" },
        { type: "zamkniete", content: "Nadmiarowe", options: ["a", "b"], answer: "A", points: 1, rationale: "r" },
      ],
    });
    // Zadanie zamknięte: litery zdjęte, klucz z treści zamieniony na literę, punkty przycięte do 20.
    expect(out[0]).toMatchObject({ type: "zamkniete", options: ["3/4", "2/6", "1/8", "2/4"], answer: "A", points: 9 });
    // Typ spoza wybranych przez nauczyciela: dostaje ten, o który prosiliśmy. Markdown znika.
    expect(out[1]).toMatchObject({ type: "obliczeniowe", content: "Oblicz: 12 · 4 + 7.", points: 2 });
    expect(out[1].options).toBeUndefined();
    // Zamknięte z jedną odpowiedzią odpada, a nadmiarowe zadania (ponad liczbę) nie wchodzą.
    expect(out).toHaveLength(2);
  });

  it("prawda/fałsz: klucz w jednej postaci", () => {
    const spec = buildRequest("tasks", tasksInput({ count: 2, types: ["prawda-falsz"] }));
    const out = spec.parse({
      tasks: [
        { type: "prawda-falsz", content: "1/2 > 1/3", options: null, answer: "prawda.", points: 1, rationale: "" },
        { type: "prawda-falsz", content: "1/2 < 1/3", options: null, answer: "FALSZ", points: 1, rationale: "" },
      ],
    });
    expect(out.map((t) => t.answer)).toEqual(["Prawda", "Fałsz"]);
  });

  it("pusta odpowiedź to błąd formatu", () => {
    const spec = buildRequest("tasks", tasksInput());
    expect(() => spec.parse({ tasks: [] })).toThrow(AIError);
    expect(() => spec.parse(null)).toThrow(/złym formacie/);
  });
});

describe("zadania z tekstu lekcji", () => {
  const material = "W 1569 r. na sejmie w Lublinie zawarto unię realną. Powstało jedno państwo.";

  it("tekst lekcji idzie na koniec danych, w granicach, z fragmentami bez zadań", () => {
    const spec = buildRequest("tasks", tasksInput({ material, focus: ["Powstało jedno państwo."] }));
    expect(spec.input).toContain(`TEKST LEKCJI (jedyne źródło faktów):\n<<<\n${material}\n>>>`);
    expect(spec.input).toContain("Ułóż zadania tylko z nich:\n- Powstało jedno państwo.");
    expect(spec.instructions).toContain("source: dosłowny cytat z TEKSTU LEKCJI");
    expect(buildRequest("tasks", tasksInput()).input).not.toContain("TEKST LEKCJI");
  });

  it("cytat „skąd” bez cudzysłowów, tylko gdy był tekst lekcji", () => {
    const reply = {
      tasks: [{ type: "zamkniete", content: "Kiedy zawarto unię lubelską?", options: ["1569", "1385"], answer: "A", points: 1, rationale: "", source: "„W 1569 r. na sejmie w Lublinie zawarto unię realną.”" }],
    };
    expect(buildRequest("tasks", tasksInput({ count: 1, material })).parse(reply)[0].source).toBe(
      "W 1569 r. na sejmie w Lublinie zawarto unię realną.",
    );
    expect(buildRequest("tasks", tasksInput({ count: 1 })).parse(reply)[0].source).toBeUndefined();
  });

  it("serwer przycina tekst lekcji i fragmenty do limitu", () => {
    const input = readInput("tasks", {
      topic: "unia lubelska",
      count: 3,
      types: ["otwarte"],
      profile,
      material: "x".repeat(MATERIAL_MAX + 500),
      focus: [...Array.from({ length: 20 }, (_, i) => `fragment ${i}`), 7],
    });
    expect(input.material).toHaveLength(MATERIAL_MAX);
    expect(input.focus).toHaveLength(12);
  });
});

describe("prezentacje", () => {
  it("konspekt: najwyżej tyle punktów, o ile prosimy", () => {
    const spec = buildRequest("outline", { topic: "fotosynteza", count: 2, profile, context: "powtórka" });
    expect(spec.input).toContain("Dodatkowy kontekst: powtórka");
    expect(spec.parse({ items: [{ title: "A", goal: "a" }, { title: "", goal: "x" }, { title: "C", goal: "c" }] })).toEqual([{ title: "A", goal: "a" }]);
  });

  it("slajd: punkty bez myślników, tytuł z konspektu, gdy model go nie poda", () => {
    const spec = buildRequest("slide", {
      topic: "fotosynteza",
      item: { title: "Co to jest?", goal: "Uczniowie wiedzą." },
      outline: [{ title: "Co to jest?", goal: "" }, { title: "Podsumowanie", goal: "" }],
      index: 0,
      profile,
      rejected: [{ draft: { title: "Stary", bullets: ["x"], notes: "", rationale: "" }, reason: "za długie" }],
    });
    expect(spec.input).toContain("2. Podsumowanie");
    expect(spec.input).toContain("Powód: za długie");
    expect(spec.parse({ title: "", bullets: ["- Światło", "• Woda", " "], notes: "n", rationale: "r" })).toEqual({
      title: "Co to jest?",
      bullets: ["Światło", "Woda"],
      notes: "n",
      rationale: "r",
    });
    expect(() => spec.parse({ title: "T", bullets: [], notes: "", rationale: "" })).toThrow(AIError);
  });

  it("slajd: układ od AI zostaje, gdy treść do niego pasuje, a inaczej wychodzą punkty", () => {
    const spec = buildRequest("slide", {
      topic: "unia lubelska",
      item: { title: "Droga do unii", goal: "Uczniowie znają daty." },
      outline: [],
      index: 0,
      profile,
      rejected: [{ draft: { title: "Stary", bullets: ["966 | Chrzest", "1025 | Koronacja"], layout: "os-czasu", notes: "", rationale: "" } }],
    });
    // AI wie, jakie są układy i w jakim była odrzucona wersja.
    for (const id of LAYOUT_IDS) expect(spec.instructions).toContain(`- ${id}:`);
    expect(spec.input).toContain('"layout":"os-czasu"');
    const parse = (layout: unknown, bullets: string[]) => spec.parse({ title: "T", layout, bullets, notes: "n", rationale: "r" });
    expect(parse("os-czasu", ["- 1385|Unia w Krewie", "1569 | Unia lubelska"])).toEqual({
      title: "T",
      layout: "os-czasu",
      bullets: ["1385 | Unia w Krewie", "1569 | Unia lubelska"],
      notes: "n",
      rationale: "r",
    });
    expect(parse("pytanie", ["Kiedy?", "1385", "✔1569"]).bullets).toEqual(["Kiedy?", "1385", "✓ 1569"]);
    // Oś z jedną datą albo nieznany układ: zwykłe punkty, bez kresek w tekście.
    const broken = parse("os-czasu", ["1569 | Unia lubelska", "potem spokój"]);
    expect(broken.bullets).toEqual(["1569: Unia lubelska", "potem spokój"]);
    expect(broken).not.toHaveProperty("layout");
    expect(parse("fajerwerki", ["a", "b"])).not.toHaveProperty("layout");
    expect(parse("punkty", ["a", "b"])).not.toHaveProperty("layout");
  });
});

describe("filmiki", () => {
  const item = { kind: "wykres" as const, title: "Wykres", goal: "Uczniowie czytają wykres." };

  it("scenariusz: tylko znane rodzaje scen", () => {
    const spec = buildRequest("storyboard", { topic: "funkcja liniowa", count: 3, profile });
    expect(spec.instructions).toContain("JĘZYK SCEN");
    expect(spec.parse({ scenes: [{ kind: "plansza", title: "Start", goal: "g" }, { kind: "film", title: "X", goal: "g" }] })).toEqual([
      { kind: "plansza", title: "Start", goal: "g" },
    ]);
  });

  it("scena: zdejmuje ``` i przekazuje uwagi kontroli do poprawki", () => {
    const code = "rodzaj: wykres\nczas: 8\nfunkcja: 2x\nx: -2..2\npunkt: 1; 3";
    const spec = buildRequest("scene", {
      topic: "funkcja liniowa",
      item,
      storyboard: [item],
      index: 0,
      profile,
      rejected: [{ draft: { code, rationale: "" }, reason: "Automatyczna kontrola ma uwagi:\n- Punkt (1; 3) nie leży na wykresie.", auto: true }],
    });
    expect(spec.input).toContain(code);
    expect(spec.input).toContain("Punkt (1; 3) nie leży na wykresie.");
    expect(spec.input).toContain("Popraw tylko wskazane miejsca");
    expect(spec.parse({ code: "```\nrodzaj: plansza\ntytuł: A\n```", rationale: "r" })).toEqual({ code: "rodzaj: plansza\ntytuł: A", rationale: "r" });
    expect(() => spec.parse({ code: "  ", rationale: "" })).toThrow(AIError);
  });

  it("unwrapCode zostawia zwykły kod bez zmian", () => {
    expect(unwrapCode("rodzaj: plansza\ntytuł: A")).toBe("rodzaj: plansza\ntytuł: A");
    expect(unwrapCode("```text\nrodzaj: plansza\n```")).toBe("rodzaj: plansza");
  });
});

describe("klucz zadania zamkniętego od AI", () => {
  const spec = () =>
    buildRequest("tasks", { topic: "wojny", count: 1, types: ["zamkniete"], profile: { subject: "historia", level: "1 LO", style: "przystepny", taskTypes: ["zamkniete"], notes: "" } });
  const parse = (options: string[], answer: string) =>
    (spec().parse({ tasks: [{ type: "zamkniete", content: "Co było potem?", options, answer, points: 1, rationale: "", source: "" }] }) as { answer: string }[])[0].answer;

  it("treść odpowiedzi zaczynająca się od „A” nie jest brana za literę A", () => {
    expect(parse(["Wybuchła wojna", "A potem zawarto pokój"], "A potem zawarto pokój")).toBe("B");
  });

  it("sama litera zostaje literą, nawet gdy odpowiedzi to litery", () => {
    expect(parse(["C", "B", "A", "D"], "A")).toBe("A");
  });
});
