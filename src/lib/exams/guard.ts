/**
 * Strażnik klucza klasówki: ta sama logika, która sprawdza quiz w filmiku, liczy rachunki
 * i równania w zadaniach klasówki.
 *
 * - Zadanie zamknięte: czy odpowiedzi się nie powtarzają i czy klucz wskazuje dobrą odpowiedź.
 * - Zadanie obliczeniowe: czy liczba w kluczu zgadza się z rachunkiem albo równaniem z treści.
 *
 * Strażnik niczego nie zmienia i niczego nie blokuje. Odzywa się tylko wtedy, gdy ma co policzyć,
 * żeby przy zadaniach bez rachunków (np. z biologii) nie dokładać szumu.
 */
import { plNumber, type Check } from "../animation/checks";
import { checkDuplicateOptions, checkQuiz, expectedFromQuestion } from "../animation/quizmath";
import type { TaskDraft } from "../types";

const LETTERS = "ABCDEFGH";

/** „B”, „b)”, „Odp. C”, „Odpowiedź: D”, „A. fotosynteza” → indeks odpowiedzi (A = 0) albo null. */
export function answerIndex(answer: string): number | null {
  const m = /^\s*(?:odp(?:owiedź|\.)?\s*:?\s*)?\(?([a-h])(?=$|[\s).:,;])/i.exec(answer);
  return m ? LETTERS.indexOf(m[1].toUpperCase()) : null;
}

/** Liczba albo ułamek: „14”, „−2,5”, „3/4”. */
const NUM = /-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?/g;

export interface KeyNumber {
  value: number;
  /** Ile cyfr po przecinku podał klucz (zaokrąglenie). Ułamek zwykły liczy się dokładnie. */
  decimals: number;
}

/**
 * Liczba z klucza zadania obliczeniowego: ta po ostatnim „=” albo jedyna liczba w kluczu.
 * „a + b = 14” → 14, „x = −3/4” → −0,75, „24 cm²” → 24. Gdy liczb jest kilka, nie zgaduje (null).
 */
export function keyNumber(answer: string): KeyNumber | null {
  const s = answer.replace(/−/g, "-");
  const tail = s.includes("=") ? s.slice(s.lastIndexOf("=") + 1) : s;
  const found = [...tail.matchAll(NUM)].map((m) => m[0]);
  if (found.length !== 1) return null;
  const [a, b] = found[0].split("/").map((x) => Number(x.trim().replace(",", ".")));
  const value = b === undefined ? a : a / b;
  if (!Number.isFinite(value)) return null;
  const decimals = b === undefined ? (found[0].split(/[.,]/)[1]?.length ?? 0) : 0;
  return { value, decimals };
}

/** Zgodność z kluczem, który mógł zaokrąglić wynik (np. 0,33 dla 1 : 3). */
function matches(key: KeyNumber, expected: number): boolean {
  const tol = key.decimals > 0 ? 0.5 * 10 ** -key.decimals + 1e-12 : 1e-9 * Math.max(1, Math.abs(expected));
  return Math.abs(key.value - expected) <= tol;
}

function checkClosed(d: TaskDraft): Check[] {
  // Puste pola nie trafiają na kartkę, a reszta dostaje kolejne litery: strażnik liczy tak samo.
  const options = (d.options ?? []).map((o) => o.trim()).filter(Boolean);
  if (options.length < 2) return [];
  const index = answerIndex(d.answer);
  if (index === null || index >= options.length) {
    const range = `A–${LETTERS[options.length - 1]}`;
    return [
      {
        status: "problem",
        ref: "answer",
        message: d.answer.trim()
          ? `Klucz „${d.answer.trim()}” nie wskazuje żadnej z odpowiedzi ${range}.`
          : `Brak klucza: wpisz literę poprawnej odpowiedzi (${range}).`,
      },
    ];
  }
  // Bez rachunku w treści strażnik sprawdza tylko powtórzone odpowiedzi.
  if (!expectedFromQuestion(d.content)) return checkDuplicateOptions(options);
  return checkQuiz({ question: d.content, options, answer: index });
}

function checkComputation(d: TaskDraft): Check[] {
  const exp = expectedFromQuestion(d.content);
  if (!exp) return [];
  const what = exp.equation ? "równanie" : "rachunek";
  const key = keyNumber(d.answer);
  if (!key) {
    return [
      {
        status: "unverified",
        ref: "answer",
        message: `W treści jest ${what} (wynik: ${exp.result}), ale klucz nie podaje jednej liczby, więc strażnik go nie porównał.`,
      },
    ];
  }
  if (matches(key, exp.value)) {
    return [{ status: "ok", ref: "answer", message: `Klucz się zgadza: ${exp.calc}.` }];
  }
  const given = plNumber(key.value);
  return [
    {
      status: "problem",
      ref: "answer",
      message: exp.equation
        ? `Klucz podaje ${given}, a rozwiązanie równania to ${exp.result}.`
        : `Klucz podaje ${given}, a ${exp.calc}.`,
    },
  ];
}

/** Sprawdza jedno zadanie klasówki. Pusta lista znaczy: nie ma tu czego policzyć. */
export function checkTask(d: TaskDraft): Check[] {
  if (d.type === "zamkniete") return checkClosed(d);
  if (d.type === "obliczeniowe") return checkComputation(d);
  return [];
}
