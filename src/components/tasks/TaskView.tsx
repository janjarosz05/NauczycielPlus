import { answerIndex, filledOptions, keyText, LETTERS } from "@/lib/exams/draft";
import type { TaskDraft } from "@/lib/types";

/** Treść zadania tak, jak zobaczy ją nauczyciel (z kluczem odpowiedzi). Poprawna odpowiedź jest zaznaczona na liście. */
export function TaskView({ draft, muted = false }: { draft: TaskDraft; muted?: boolean }) {
  const options = draft.type === "zamkniete" ? filledOptions(draft) : [];
  const correct = options.length ? answerIndex(draft.answer) : null;
  return (
    <div className={muted ? "space-y-1 text-muted" : "space-y-1"}>
      <p className="whitespace-pre-wrap">{draft.content}</p>
      {options.length > 0 && (
        <ul className="space-y-0.5 pl-4 text-sm">
          {options.map((o, i) => (
            <li key={i} className={i === correct ? "font-semibold" : undefined}>
              {LETTERS[i]}. {o}
              {i === correct && (
                <span className="text-ok" aria-hidden>
                  {" "}
                  ✓
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm whitespace-pre-wrap">
        <span className="text-muted">Klucz:</span> {keyText(draft) || <em className="text-muted">brak</em>}
      </p>
    </div>
  );
}
