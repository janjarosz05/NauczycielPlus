import type { Grounding } from "@/lib/exams/material";
import type { TaskDraft } from "@/lib/types";

const flat = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * „Skąd”: zdanie z tekstu lekcji, na którym opiera się zadanie. Nauczyciel od razu widzi, czy zadanie
 * jest z jego lekcji, i wie, gdzie szukać w tekście (numer fragmentu). Gdy to samo zdanie stoi już
 * w treści zadania albo w odpowiedziach, nie powtarzamy go: zostaje sam numer fragmentu.
 */
export function SourceLine({ grounding, draft }: { grounding: Grounding | null; draft: TaskDraft }) {
  if (!grounding?.passage || !grounding.source) return null;
  const where = `fragment ${grounding.passage.index + 1} tekstu lekcji`;
  const tag = grounding.quoted ? `Skąd: ${where}` : `Najbliżej: ${where}`;
  const inTask = flat([draft.content, ...(draft.options ?? [])].join(" ")).includes(flat(grounding.source));
  return (
    <p className="source-line" data-testid="task-source">
      {inTask ? (
        <span className="source-tag">{tag} (to zdanie jest w zadaniu)</span>
      ) : (
        <>
          <span className="source-tag">{tag}</span>
          <span>„{grounding.source}”</span>
        </>
      )}
    </p>
  );
}
