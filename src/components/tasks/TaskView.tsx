import { LETTERS } from "@/lib/export/sheet";
import type { TaskDraft } from "@/lib/types";

/** Treść zadania tak, jak zobaczy ją nauczyciel (z kluczem odpowiedzi). */
export function TaskView({ draft, muted = false }: { draft: TaskDraft; muted?: boolean }) {
  return (
    <div className={muted ? "space-y-1 text-muted" : "space-y-1"}>
      <p className="whitespace-pre-wrap">{draft.content}</p>
      {draft.options && draft.options.some((o) => o.trim()) && (
        <ul className="space-y-0.5 pl-4 text-sm">
          {draft.options
            .filter((o) => o.trim())
            .map((o, i) => (
              <li key={i}>
                {LETTERS[i]}. {o}
              </li>
            ))}
        </ul>
      )}
      <p className="text-sm">
        <span className="text-muted">Klucz:</span> {draft.answer || <em className="text-muted">brak</em>}
      </p>
    </div>
  );
}
