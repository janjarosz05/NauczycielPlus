/**
 * Treść zadania i jego klucz: jedno miejsce na zasady, które muszą się zgadzać w formularzu,
 * na kartce, w kluczu, w kontroli i w grupie B.
 *
 * Najważniejsza: puste odpowiedzi nie trafiają na kartkę, a reszta dostaje kolejne litery.
 * Dlatego litera w kluczu zawsze liczy się po usunięciu pustych pól.
 */
import type { TaskDraft } from "../types";

/** Litery odpowiedzi. Zadanie zamknięte ma najwyżej tyle odpowiedzi, ile jest tu liter. */
export const LETTERS = "ABCDEFGH";

/** Litera odpowiedzi na początku klucza: „B”, „b)”, „Odp. C”, „Odpowiedź: D”, „A. fotosynteza”. */
const ANSWER_LETTER = /^\s*(?:odp(?:owiedź|\.)?\s*:?\s*)?\(?([a-h])(?=$|[\s).:,;])/i;

/** „B”, „b)”, „Odp. C”, „Odpowiedź: D”, „A. fotosynteza” → indeks odpowiedzi (A = 0) albo null. */
export function answerIndex(answer: string): number | null {
  const m = ANSWER_LETTER.exec(answer);
  return m ? LETTERS.indexOf(m[1].toUpperCase()) : null;
}

/** Ten sam klucz z inną literą: („Odp. C”, 0) → „Odp. A”. Null, gdy klucz nie zaczyna się literą odpowiedzi. */
export function withAnswerLetter(answer: string, index: number): string | null {
  const m = ANSWER_LETTER.exec(answer);
  if (!m || index < 0 || index >= LETTERS.length) return null;
  const at = m.index + m[0].length - 1;
  const letter = m[1] === m[1].toLowerCase() ? LETTERS[index].toLowerCase() : LETTERS[index];
  return answer.slice(0, at) + letter + answer.slice(at + 1);
}

/** Co stoi w kluczu po literze: „B. fotosynteza” → „fotosynteza”, „C)” → „”. */
export function afterAnswerLetter(answer: string): string {
  const m = ANSWER_LETTER.exec(answer);
  return m ? answer.slice(m.index + m[0].length).replace(/^[\s).:,;–-]+/, "").trim() : answer.trim();
}

/** Odpowiedzi tak, jak trafią na kartkę: bez pustych pól. */
export const filledOptions = (d: Pick<TaskDraft, "options">): string[] => (d.options ?? []).map((o) => o.trim()).filter(Boolean);

/**
 * Zadanie z formularza gotowe do zapisu. Puste odpowiedzi znikają, a litera w kluczu idzie za odpowiedzią,
 * którą nauczyciel zaznaczył: przy „król, (puste), sejm” i zaznaczonym C na kartce jest „B. sejm”, więc klucz to B.
 * Gdy zaznaczone było puste pole, klucz zostaje pusty i kontrola o tym mówi.
 */
export function tidyTask(d: TaskDraft): TaskDraft {
  const rest = { ...d, content: d.content.trim(), answer: d.answer.trim() };
  delete rest.options;
  if (d.type !== "zamkniete") return rest;
  const raw = d.options ?? [];
  const kept = raw.flatMap((o, i) => (o.trim() ? [i] : []));
  const marked = answerIndex(rest.answer);
  const answer = marked === null ? rest.answer : (withAnswerLetter(rest.answer, kept.indexOf(marked)) ?? "");
  return { ...rest, answer, options: kept.map((i) => raw[i].trim()) };
}

/** Klucz dla nauczyciela: przy zadaniu zamkniętym litera razem z treścią odpowiedzi („B. fotosynteza”). */
export function keyText(d: TaskDraft): string {
  const answer = d.answer.trim();
  if (d.type !== "zamkniete") return answer;
  const at = answerIndex(answer);
  const option = at === null ? undefined : filledOptions(d)[at];
  return option && !afterAnswerLetter(answer) ? `${LETTERS[at!]}. ${option}` : answer;
}

/**
 * Czy to to samo zadanie dla ucznia i w kluczu. Nie liczy się kolejność pól, puste odpowiedzi ani spacje
 * na końcach, więc zapis bez zmian nie udaje poprawki nauczyciela.
 */
export function sameDraft(a: TaskDraft, b: TaskDraft): boolean {
  const flat = (d: TaskDraft) => {
    const options = d.type === "zamkniete" ? filledOptions(d) : [];
    return JSON.stringify([d.type, d.content.trim(), options, d.answer.trim(), d.points]);
  };
  return flat(a) === flat(b);
}
