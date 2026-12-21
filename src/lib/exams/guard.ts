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
import { checkDuplicateOptions, checkQuiz, joinThousands, locateMath } from "../animation/quizmath";
import type { TaskDraft } from "../types";
import { answerIndex, filledOptions, LETTERS } from "./draft";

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
  const s = joinThousands(answer).replace(/−/g, "-");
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

/**
 * Czy rachunek z treści to całe zadanie. Gdy obok stoją inne liczby („Cena 500 zł. Oblicz 10% z 200 i odejmij od
 * ceny”), wynik zadania może być inny niż wynik samego rachunku, więc niezgodność to nie dowód błędu.
 */
function isWholeTask(content: string): boolean {
  const text = joinThousands(content);
  const spot = locateMath(text);
  return !!spot && !/\d/.test(text.slice(0, spot.start) + text.slice(spot.end));
}

/** Niezgodność w zadaniu z innymi liczbami: aplikacja mówi, co widzi, ale nie twierdzi, że klucz jest zły. */
const soften = (c: Check): Check =>
  c.status === "problem" && c.ref === "answer"
    ? { ...c, status: "unverified", message: `${c.message} W treści są też inne liczby, więc to może być tylko część zadania. Sprawdź klucz.` }
    : c;

function checkClosed(d: TaskDraft): Check[] {
  // Puste pola nie trafiają na kartkę, a reszta dostaje kolejne litery: strażnik liczy tak samo.
  const options = filledOptions(d);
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
  if (!locateMath(joinThousands(d.content))) return checkDuplicateOptions(options);
  const checks = checkQuiz({ question: d.content, options, answer: index });
  return isWholeTask(d.content) ? checks : checks.map(soften);
}

function checkComputation(d: TaskDraft): Check[] {
  const exp = locateMath(joinThousands(d.content))?.expected;
  if (!exp) return [];
  const what = exp.equation ? "równanie" : "rachunek";
  const key = keyNumber(d.answer);
  if (!key) {
    return [
      {
        status: "unverified",
        ref: "answer",
        message: `W treści jest ${what} (wynik: ${exp.result}), ale klucz nie podaje jednej liczby, więc aplikacja go nie porównała.`,
      },
    ];
  }
  if (matches(key, exp.value)) {
    return [{ status: "ok", ref: "answer", message: `Klucz się zgadza: ${exp.calc}.` }];
  }
  const given = plNumber(key.value);
  const wrong: Check = {
    status: "problem",
    ref: "answer",
    message: exp.equation ? `Klucz podaje ${given}, a rozwiązanie równania to ${exp.result}.` : `Klucz podaje ${given}, a ${exp.calc}.`,
  };
  return [isWholeTask(d.content) ? wrong : soften(wrong)];
}

/** Sprawdza jedno zadanie klasówki. Pusta lista znaczy: nie ma tu czego policzyć. */
export function checkTask(d: TaskDraft): Check[] {
  if (d.type === "zamkniete") return checkClosed(d);
  if (d.type === "obliczeniowe") return checkComputation(d);
  return [];
}
