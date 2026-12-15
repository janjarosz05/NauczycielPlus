import type { OutlineDraft, SlideDraft, TaskDraft, TaskType, TeacherProfile } from "../types";
import { STYLE_LABELS } from "../types";
import { AIError, takeDebugFailure, takeDebugSloppy } from "./errors";
import { spots, taskFromSpot, usedSources } from "./mockMaterial";
import { mockScene, mockSceneFix, mockStoryboard, spoilScene } from "./mockVideo";
import type { AIProvider, ProposeOutlineInput, ProposeSlideInput, ProposeTasksInput } from "./provider";

const debugStorage = () => (typeof localStorage === "undefined" ? undefined : localStorage);

/** Udaje czas pracy modelu. Na życzenie (localStorage, patrz errors.ts) udaje też awarię sieci. */
async function wait(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
  if (takeDebugFailure(debugStorage())) throw new AIError("network");
}

let counter = 0;

function makeTask(type: TaskType, input: ProposeTasksInput, n: number): TaskDraft {
  const { topic, profile, rejected } = input;
  const subject = profile.subject || "przedmiot";
  const level = profile.level || "dowolny poziom";
  const lastReason = rejected?.at(-1)?.reason;
  const why =
    `Przykładowa propozycja (udawane AI). Typ dobrany z Twojego profilu, ` +
    `styl: ${STYLE_LABELS[profile.style].toLowerCase()}, poziom: ${level}.` +
    (lastReason ? ` Uwzględniam Twoją uwagę: „${lastReason}”.` : "");

  switch (type) {
    case "zamkniete":
      return {
        type,
        content: `(${subject}) Które zdanie najlepiej opisuje zagadnienie „${topic}”? [wariant ${n}]`,
        options: [
          `Definicja pojęcia „${topic}”`,
          "Częsty błąd uczniów",
          "Pojęcie z innego działu",
          "Zdanie prawdziwe tylko częściowo",
        ],
        answer: "A",
        points: 1,
        rationale: why,
      };
    case "otwarte":
      return {
        type,
        content: `Wyjaśnij własnymi słowami, czym jest „${topic}”, i podaj przykład z życia codziennego. [wariant ${n}]`,
        answer: "Poprawna definicja + trafny, samodzielny przykład.",
        points: 3,
        rationale: why + " Zadanie otwarte sprawdza rozumienie, a nie zapamiętanie.",
      };
    case "prawda-falsz":
      return {
        type,
        content: `Prawda czy fałsz: „${topic}” dotyczy wyłącznie sytuacji szczególnych. [wariant ${n}]`,
        answer: "Fałsz",
        points: 1,
        rationale: why,
      };
    case "uzupelnianie":
      return {
        type,
        content: `Uzupełnij: Najważniejszą cechą zagadnienia „${topic}” jest ________. [wariant ${n}]`,
        answer: "(wpisz oczekiwaną odpowiedź)",
        points: 1,
        rationale: why + " Luka wymaga od Ciebie wpisania klucza, bo udawane AI go nie zna.",
      };
    case "obliczeniowe": {
      // Prawdziwy rachunek albo równanie, żeby strażnik klucza i grupa B miały co liczyć także w trybie próbnym.
      const a = (n % 7) + 2;
      const b = (n % 5) + 3;
      const c = (n % 9) + 1;
      const equation = n % 2 === 0;
      return {
        type,
        content: equation ? `Rozwiąż równanie: ${a}x + ${c} = ${a * b + c}.` : `Oblicz: ${a * 4} · ${b} + ${c}.`,
        answer: equation ? `x = ${b}` : String(a * 4 * b + c),
        points: 2,
        rationale: why + " Udawane AI nie łączy rachunku z tematem: to tylko przykład zadania, które logika umie sprawdzić.",
      };
    }
  }
}

const OUTLINE: ((topic: string) => OutlineDraft)[] = [
  (t) => ({ title: `${t}: o czym dziś porozmawiamy?`, goal: "Uczniowie wiedzą, czego dotyczy lekcja i po co się jej uczą." }),
  (t) => ({ title: "Najważniejsze pojęcia", goal: `Uczniowie znają i rozumieją kluczowe pojęcia tematu „${t}”.` }),
  () => ({ title: "Jak to działa? Krok po kroku", goal: "Uczniowie potrafią opisać przebieg zjawiska w kolejnych krokach." }),
  () => ({ title: "Przykład z życia codziennego", goal: "Uczniowie łączą temat z własnym doświadczeniem." }),
  () => ({ title: "Częste błędy", goal: "Uczniowie wiedzą, czego unikać i dlaczego." }),
  () => ({ title: "Sprawdź się: pytania do klasy", goal: "Uczniowie samodzielnie odpowiadają na pytania kontrolne." }),
  () => ({ title: "Podsumowanie", goal: "Uczniowie potrafią w trzech zdaniach powtórzyć najważniejsze wnioski." }),
];

function profileNote(profile: TeacherProfile) {
  return `styl: ${STYLE_LABELS[profile.style].toLowerCase()}, poziom: ${profile.level || "dowolny poziom"}`;
}

/** Udawane AI: zwraca przewidywalne, szablonowe propozycje bez klucza API. */
export const mockProvider: AIProvider = {
  name: "Udawane AI (bez klucza API)",
  mode: "mock",

  async proposeTasks(input) {
    await wait(500);
    const types = input.types.length ? input.types : (["otwarte"] as TaskType[]);
    // Z tekstem lekcji: zadania z jego zdań, na zmianę z kolejnych fragmentów, bez zdań już użytych.
    const used = usedSources(input);
    const all = input.material?.trim() ? spots(input.material, input.focus) : [];
    const fresh = all.filter((s) => !used.has(s.sentence));
    const pool = fresh.length ? fresh : all;
    // Prośba o pominięte fragmenty zaczyna od pierwszego zdania każdego z nich; zwykła prośba od kolejnego miejsca.
    const start = pool.length && !input.focus?.length ? counter % pool.length : 0;
    let next = 0;
    const drafts: TaskDraft[] = Array.from({ length: input.count }, (_, i) => {
      counter += 1;
      const type = types[i % types.length];
      if (!pool.length || type === "obliczeniowe") return makeTask(type, input, counter);
      const spot = pool[(start + next++) % pool.length];
      return taskFromSpot(type, spot, input, counter);
    });
    // Karta pokazuje „Szablon”, żeby nikt nie wziął przykładu za propozycję prawdziwego AI.
    return drafts.map((d) => ({ ...d, sample: true as const }));
  },

  async proposeOutline({ topic, count }: ProposeOutlineInput) {
    await wait(500);
    const t = topic.trim() || "Temat lekcji";
    const capitalized = t.charAt(0).toUpperCase() + t.slice(1);
    return Array.from({ length: count }, (_, i) =>
      i < OUTLINE.length
        ? OUTLINE[i](capitalized)
        : { title: `Pogłębienie ${i - OUTLINE.length + 2}`, goal: "Uczniowie poznają dodatkowy aspekt tematu." },
    );
  },

  async proposeSlide({ topic, item, outline, index, profile, rejected }: ProposeSlideInput) {
    await wait(400 + index * 80);
    counter += 1;
    const lastReason = rejected?.at(-1)?.reason;
    return {
      title: item.title,
      bullets: [
        `Główna myśl slajdu „${item.title}” [wariant ${counter}]`,
        `Przykład związany z tematem „${topic}”`,
        "Pytanie do klasy, które sprawdza zrozumienie",
      ],
      notes: `Cel slajdu: ${item.goal} Zacznij od pytania, co uczniowie już wiedzą.`,
      rationale:
        `Przykładowa treść (udawane AI). Slajd ${index + 1} z ${outline.length}, ${profileNote(profile)}.` +
        (lastReason ? ` Uwzględniam Twoją uwagę: „${lastReason}”.` : ""),
    } satisfies SlideDraft;
  },

  async proposeStoryboard(input) {
    await wait(500);
    return mockStoryboard(input);
  },

  async proposeScene(input) {
    // Prośba o poprawkę po uwagach automatycznej kontroli: poprawiamy odesłaną wersję, nie piszemy nowej.
    const sent = input.rejected?.at(-1);
    if (sent?.auto) {
      await wait(400);
      return mockSceneFix(sent);
    }
    // Przełącznik testowy czytamy od razu, żeby przy scenach pisanych równolegle było wiadomo, która wyjdzie niedbale.
    const sloppy = takeDebugSloppy(debugStorage());
    await wait(400 + input.index * 80);
    counter += 1;
    const draft = mockScene(input, (input.rejected?.length ?? 0) + counter);
    return sloppy ? spoilScene(draft) : draft;
  },
};
