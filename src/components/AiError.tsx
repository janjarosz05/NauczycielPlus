"use client";

/** Komunikat o nieudanym zapytaniu do AI z przyciskiem ponowienia. Praca nauczyciela zostaje nietknięta. */
export function AiError({ message, onRetry, disabled }: { message: string; onRetry: () => void; disabled?: boolean }) {
  return (
    <div role="alert" data-testid="ai-error" className="ai-error">
      <p>
        <span aria-hidden>✗ </span>
        {message}
      </p>
      <button type="button" className="btn" disabled={disabled} onClick={onRetry}>
        Spróbuj jeszcze raz
      </button>
    </div>
  );
}
