"use client";

/** Komunikat o nieudanym zapytaniu do AI z przyciskiem ponowienia. Praca nauczyciela zostaje nietknięta. */
export function AiError({ message, onRetry, disabled }: { message: string; onRetry: () => void; disabled?: boolean }) {
  return (
    <div
      role="alert"
      data-testid="ai-error"
      className="flex flex-wrap items-center gap-3 rounded-md border border-red-300 bg-card p-3 text-sm text-red-600"
    >
      <span className="min-w-48 flex-1">{message}</span>
      <button type="button" className="btn" disabled={disabled} onClick={onRetry}>
        Spróbuj jeszcze raz
      </button>
    </div>
  );
}
