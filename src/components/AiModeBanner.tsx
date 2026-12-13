import { getProvider } from "@/lib/ai";

/** Pasek nad każdą stroną: czy treści pisze prawdziwe AI, czy szablony trybu próbnego. */
export function AiModeBanner() {
  const provider = getProvider();
  if (provider.mode === "real") {
    return (
      <div role="note" data-testid="ai-mode" className="border-b border-border bg-background px-4 py-1.5 text-center text-xs text-muted">
        Prawdziwe AI: {provider.name}. Każdą propozycję i tak sprawdzasz Ty.
      </div>
    );
  }
  return (
    <div
      role="note"
      data-testid="ai-mode"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
    >
      <strong>Tryb próbny: treści to szablony, nie prawdziwe AI.</strong> Sprawdzisz tu przebieg pracy, ale nie jakość
      treści.
    </div>
  );
}
