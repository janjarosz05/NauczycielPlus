import { describe, expect, it } from "vitest";
import { expectedFromQuestion } from "../animation/quizmath";
import type { TaskDraft } from "../types";
import { answerIndex, withAnswerLetter } from "./draft";
import { checkTask, keyNumber } from "./guard";
import { makeVariant, SAME_NOTE } from "./variant";

const task = (type: TaskDraft["type"], content: string, answer: string, options?: string[]): TaskDraft => ({
  type,
  content,
  answer,
  options,
  points: 2,
  rationale: "",
});

const calc = (content: string, answer: string) => task("obliczeniowe", content, answer);
const closed = (content: string, options: string[], answer: string) => task("zamkniete", content, answer, options);

const confirmed = (d: TaskDraft) => {
  const checks = checkTask(d);
  return checks.some((c) => c.status === "ok") && !checks.some((c) => c.status === "problem");
};

/** Zadania, w których logika umie zmienić liczby. */
const COMPUTABLE: TaskDraft[] = [
  calc("Oblicz: 12 · 3 + 4.", "40"),
  calc("Oblicz: 48 : 6 − 5", "3"),
  calc("Rozwiąż równanie: 2x + 3 = 11.", "x = 4"),
  calc("Rozwiąż równanie 5x − 4 = 3x + 10", "x = 7"),
  calc("Ile to 20% z 150 zł?", "30 zł"),
  calc("Oblicz 2,5 · 4 + 1,5.", "11,5"),
  calc("Oblicz (12 + 8) : 4 · 3.", "(12 + 8) : 4 · 3 = 15"),
  calc("Oblicz pole prostokąta: 6 · 7.", "42 cm²"),
  calc("Oblicz 2^3 + 5.", "13"),
  closed("Ile to 3 · 4 + 2?", ["12", "14", "20", "18"], "B"),
  closed("Ile wynosi x w równaniu 2x + 3 = 11?", ["x = 3", "x = 5", "x = 4", "x = 8"], "Odp. C"),
  closed("Ile to 25% z 80?", ["20", "25", "40", ""], "a)"),
];

describe("grupa B: inne liczby i klucz policzony przez aplikację", () => {
  it("zmienia liczby, liczy klucz i strażnik go potwierdza (każde zadanie, 25 losowań)", () => {
    for (const a of COMPUTABLE) {
      expect(confirmed(a), `klucz A: ${a.content}`).toBe(true);
      for (let roll = 0; roll < 25; roll++) {
        const b = makeVariant(a, "zadanie", roll);
        const where = `${a.content} / losowanie ${roll}\n${JSON.stringify(b.draft)}`;
        expect(b.how, where).toBe("numbers");
        expect(b.draft.content, where).not.toBe(a.content);
        expect(confirmed(b.draft), where).toBe(true);
        expect(b.draft.points).toBe(a.points);
        expect(b.draft.type).toBe(a.type);
        // Inny wynik niż w grupie A: odpowiedź od sąsiada nie pasuje.
        expect(expectedFromQuestion(b.draft.content)?.value, where).not.toBe(expectedFromQuestion(a.content)?.value);
        expect(b.note, where).toContain("sama policzyła klucz");
      }
    }
  });

  it("wynik jest tak samo prosty jak w grupie A: ten sam znak i nie więcej cyfr po przecinku", () => {
    for (const a of COMPUTABLE) {
      const before = expectedFromQuestion(a.content)!.value;
      for (let roll = 0; roll < 25; roll++) {
        const after = expectedFromQuestion(makeVariant(a, "x", roll).draft.content)!.value;
        expect(Math.sign(after)).toBe(Math.sign(before));
        if (Number.isInteger(before)) expect(Number.isInteger(after), `${a.content}: ${after}`).toBe(true);
      }
    }
  });

  it("zachowuje zapis klucza: jednostkę, „x =” i całe działanie", () => {
    const unit = makeVariant(calc("Oblicz pole prostokąta: 6 · 7.", "42 cm²"), "u").draft;
    expect(unit.answer).toMatch(/^\d+ cm²$/);
    const eq = makeVariant(calc("Rozwiąż równanie: 2x + 3 = 11.", "x = 4"), "e").draft;
    expect(eq.answer).toMatch(/^x = \d+$/);
    expect(keyNumber(eq.answer)?.value).toBe(expectedFromQuestion(eq.content)?.value);
    // Klucz, który powtarza działanie, dostaje całe nowe działanie, a nie stare liczby z nowym wynikiem.
    const full = makeVariant(calc("Oblicz (12 + 8) : 4 · 3.", "(12 + 8) : 4 · 3 = 15"), "f").draft;
    expect(full.answer).toBe(expectedFromQuestion(full.content)?.calc);
    expect(full.answer).not.toContain("(12 + 8)");
  });

  it("nie rusza wykładnika potęgi i zostawia okrągłe liczby okrągłymi", () => {
    for (let roll = 0; roll < 25; roll++) {
      expect(makeVariant(calc("Oblicz 2^3 + 5.", "13"), "p", roll).draft.content).toMatch(/^Oblicz \d\^3 \+ \d+\.$/);
      const pct = makeVariant(calc("Ile to 20% z 150 zł?", "30 zł"), "q", roll).draft.content;
      const [, percent, of] = /^Ile to (\d+)% z (\d+) zł\?$/.exec(pct)!;
      expect(Number(percent) % 10).toBe(0);
      expect(Number(of) % 10).toBe(0);
      expect(Number(percent)).toBeLessThanOrEqual(100);
    }
  });

  it("dzielenie bez reszty zostaje dzieleniem bez reszty", () => {
    for (let roll = 0; roll < 25; roll++) {
      const b = makeVariant(calc("Oblicz: 48 : 6 − 5", "3"), "d", roll).draft.content;
      const [, x, y] = /^Oblicz: (\d+) : (\d+) − \d+$/.exec(b)!;
      expect(Number(x) % Number(y), b).toBe(0);
    }
  });

  it("dzielenie nawiasu też zostaje bez reszty, a połówki zostają połówkami", () => {
    for (let roll = 0; roll < 25; roll++) {
      const b = makeVariant(calc("Oblicz (12 + 8) : 4 · 3.", "15"), "n", roll).draft.content;
      const [, p, q, r] = /^Oblicz \((\d+) \+ (\d+)\) : (\d+) · \d+\.$/.exec(b)!;
      expect((Number(p) + Number(q)) % Number(r), b).toBe(0);
      const half = makeVariant(calc("Oblicz 2,5 · 4 + 1,5.", "11,5"), "h", roll).draft.content;
      expect(half, half).toMatch(/^Oblicz \d,5 · \d \+ \d,5\.$/);
    }
  });

  it("w zadaniu zamkniętym przesuwa wszystkie odpowiedzi o tyle samo i wskazuje nową literę", () => {
    const a = closed("Ile to 3 · 4 + 2?", ["12", "14", "20", "18"], "B");
    for (let roll = 0; roll < 25; roll++) {
      const b = makeVariant(a, "z", roll).draft;
      const right = expectedFromQuestion(b.content)!.value;
      const values = b.options!.map(Number);
      expect(values[answerIndex(b.answer)!]).toBe(right);
      // Odległości błędnych odpowiedzi od poprawnej jak w grupie A: −2, +6, +4.
      expect(values.map((v) => v - right).sort((p, q) => p - q)).toEqual([-2, 0, 4, 6]);
    }
  });

  it("to samo zadanie i to samo losowanie dają tę samą wersję, a inne losowanie zwykle inną", () => {
    const a = calc("Oblicz: 12 · 3 + 4.", "40");
    expect(makeVariant(a, "id1", 0)).toEqual(makeVariant(a, "id1", 0));
    const versions = new Set(Array.from({ length: 10 }, (_, roll) => makeVariant(a, "id1", roll).draft.content));
    expect(versions.size).toBeGreaterThan(3);
  });
});

describe("grupa B: inna kolejność odpowiedzi", () => {
  const a = closed("Które organelle prowadzą fotosyntezę?", ["Mitochondria", "Chloroplasty", "Rybosomy", " "], "B");

  it("przestawia odpowiedzi i klucz razem z nimi", () => {
    for (let roll = 0; roll < 25; roll++) {
      const b = makeVariant(a, "o", roll);
      expect(b.how).toBe("options");
      expect([...b.draft.options!].sort()).toEqual(["Chloroplasty", "Mitochondria", "Rybosomy"]);
      expect(b.draft.options).not.toEqual(["Mitochondria", "Chloroplasty", "Rybosomy"]);
      expect(b.draft.options![answerIndex(b.draft.answer)!]).toBe("Chloroplasty");
      expect(b.draft.content).toBe(a.content);
    }
  });

  it("poprawna odpowiedź zawsze trafia pod inną literę niż w grupie A", () => {
    const two = closed("Czy 7 jest liczbą pierwszą?", ["tak", "nie"], "A");
    for (let roll = 0; roll < 200; roll++) {
      expect(answerIndex(makeVariant(a, "o", roll).draft.answer)).not.toBe(1);
      expect(makeVariant(two, "t", roll).draft.answer).toBe("B");
    }
  });

  it("zachowuje zapis klucza z dopiskiem", () => {
    expect(withAnswerLetter("Odp. C", 0)).toBe("Odp. A");
    expect(withAnswerLetter("b) chloroplasty", 3)).toBe("d) chloroplasty");
    expect(withAnswerLetter("chloroplasty", 1)).toBeNull();
  });

  it("nie przestawia odpowiedzi, które odwołują się do siebie", () => {
    for (const last of ["Żadna z powyższych", "Odpowiedzi A i B są poprawne", "Wszystkie odpowiedzi są poprawne"]) {
      const b = makeVariant(closed("Co jest prawdą?", ["Pierwsze", "Drugie", last], "C"), "r");
      expect(b.how, last).toBe("same");
      expect(b.note).toBe(SAME_NOTE.crossRefs);
    }
  });

  it("bez czytelnego klucza niczego nie przestawia", () => {
    const b = makeVariant(closed("Co jest prawdą?", ["Pierwsze", "Drugie"], "pierwsze"), "k");
    expect(b.how).toBe("same");
    expect(b.note).toBe(SAME_NOTE.noKey);
  });

  it("zadanie z rachunkiem, ale ze słownymi odpowiedziami, dostaje tylko inną kolejność", () => {
    const b = makeVariant(closed("Ile to 3 · 4?", ["dwanaście", "czternaście", "siedem"], "A"), "s");
    expect(b.how).toBe("options");
    expect(b.draft.content).toBe("Ile to 3 · 4?");
  });
});

describe("grupa B: aplikacja mówi, czego nie umie", () => {
  const sameAs = (a: TaskDraft, note: string) => {
    const b = makeVariant(a, "n");
    expect(b.how).toBe("same");
    expect(b.draft).toEqual(a);
    expect(b.note).toBe(note);
  };

  it("zadania otwarte, prawda/fałsz i z luką zostają takie same", () => {
    sameAs(task("otwarte", "Wyjaśnij, czym jest fotosynteza.", "definicja + przykład"), SAME_NOTE.kind);
    sameAs(task("prawda-falsz", "Fotosynteza zachodzi w mitochondriach.", "Fałsz"), SAME_NOTE.kind);
    sameAs(task("uzupelnianie", "Stolicą Polski jest ________.", "Warszawa"), SAME_NOTE.kind);
  });

  it("zadanie obliczeniowe bez rachunku w treści zostaje takie samo", () => {
    sameAs(calc("Oblicz pole trójkąta o podstawie a i wysokości h.", "P = a·h/2"), SAME_NOTE.noMath);
  });

  it("zadanie tekstowe z liczbami poza działaniem zostaje takie samo", () => {
    sameAs(calc("W klasie jest 30 uczniów. Oblicz 20% z 30.", "6"), SAME_NOTE.otherNumbers);
  });

  it("nie buduje wersji B na kluczu, który się nie zgadza albo nie podaje jednej liczby", () => {
    sameAs(calc("Oblicz: 12 · 3 + 4.", "41"), SAME_NOTE.keyMismatch);
    sameAs(calc("Oblicz: 12 · 3 + 4.", "40 (1 pkt za metodę, 1 pkt za wynik)"), SAME_NOTE.keyUnclear);
  });

  it("wynik, którego nie da się zapisać dokładnie, zostaje bez zmian", () => {
    sameAs(calc("Oblicz: 1 : 3", "0,33"), SAME_NOTE.noNiceNumbers);
  });
});

describe("grupa B: klucz i duże liczby", () => {
  const base = { points: 1, rationale: "" };

  it("klucz z dopisaną starą liczbą nie zostaje w grupie B", () => {
    for (let roll = 0; roll < 10; roll++) {
      const a = { ...base, type: "zamkniete" as const, content: "Oblicz: 3 · 4 + 2", options: ["10", "14", "24", "18"], answer: "B. 14" };
      const b = makeVariant(a, "s", roll);
      expect(b.how).toBe("numbers");
      expect(b.draft.answer).toMatch(/^[ACD]$/);
      expect(checkTask(b.draft).some((c) => c.status === "ok")).toBe(true);
    }
  });

  it("liczby ze spacją w środku też dostają inne wartości i zachowują zapis", () => {
    const a = { ...base, type: "obliczeniowe" as const, content: "Oblicz 5% z 12 000 zł.", answer: "600 zł" };
    const b = makeVariant(a, "s");
    expect(b.how).toBe("numbers");
    expect(b.draft.content).toMatch(/^Oblicz \d% z \d\d\u00a0000 zł\.$/);
    expect(checkTask(b.draft).map((c) => c.status)).toEqual(["ok"]);
    // Gdy logika niczego nie zmienia, zadanie zostaje znak w znak takie jak w grupie A.
    const same = makeVariant({ ...a, content: "Firma ma 3 oddziały. Oblicz 5% z 12 000 zł." }, "s");
    expect(same).toMatchObject({ how: "same", draft: { content: "Firma ma 3 oddziały. Oblicz 5% z 12 000 zł." } });
  });
});
