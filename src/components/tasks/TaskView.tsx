import { answerIndex, filledOptions, keyText, LETTERS } from "@/lib/exams/draft";
import type { TaskDraft } from "@/lib/types";

/** Treść zadania tak, jak widzi ją nauczyciel: z kluczem i poprawną odpowiedzią zaznaczoną na liście. */
export function TaskView({ draft, big = false, muted = false }: { draft: TaskDraft; big?: boolean; muted?: boolean }) {
  const options = draft.type === "zamkniete" ? filledOptions(draft) : [];
  const correct = options.length ? answerIndex(draft.answer) : null;
  return (
    <div className={`space-y-2 ${muted ? "text-muted" : ""}`}>
      <p className={`break-words whitespace-pre-wrap ${big ? "move-question" : ""}`}>{draft.content}</p>
      {options.length > 0 && (
        <ul className="space-y-1">
          {options.map((o, i) => (
            <li key={i} className={`pl-7 -indent-7 ${i === correct ? "font-bold" : ""}`}>
              <span className={`inline-block w-7 indent-0 ${i === correct ? "text-ok" : "text-muted"}`}>{LETTERS[i]}.</span> {o}
              {i === correct && <span className="whitespace-nowrap text-ok"> ✓ klucz</span>}
            </li>
          ))}
        </ul>
      )}
      {/* Przy zadaniu zamkniętym klucz widać już na liście odpowiedzi. */}
      {(correct === null || correct >= options.length) && (
        <p className="break-words whitespace-pre-wrap">
          <span className="text-muted">Klucz:</span> {keyText(draft) || <span className="text-muted">brak</span>}
        </p>
      )}
    </div>
  );
}
