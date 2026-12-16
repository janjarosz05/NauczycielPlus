"use client";

import Link from "next/link";
import { useAiState } from "@/lib/ai/status";

const quiet = "border-b border-border bg-background px-4 py-1.5 text-center text-xs text-muted";
const warn =
  "border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100";

/** Pasek nad każdą stroną: czy treści pisze prawdziwe AI, czy szablony trybu próbnego, i co zrobić, żeby to zmienić. */
export function AiModeBanner() {
  const { mode, error } = useAiState();
  switch (mode) {
    case "checking":
      return (
        <div role="status" data-testid="ai-mode" className={quiet}>
          Sprawdzam, czy działa prawdziwe AI…
        </div>
      );
    case "real":
      return (
        <div role="note" data-testid="ai-mode" className={quiet}>
          Prawdziwe AI jest włączone. Każdą propozycję i tak sprawdzasz Ty.
        </div>
      );
    case "needs-code":
      return (
        <div role="note" data-testid="ai-mode" className={warn}>
          <strong>Prawdziwe AI czeka na kod dostępu.</strong> Wpisz go w{" "}
          <Link href="/profil#ai" className="font-medium underline">
            Profilu
          </Link>
          . Do tego czasu AI nie przygotuje propozycji.
        </div>
      );
    case "offline":
      return (
        <div role="note" data-testid="ai-mode" className={warn}>
          {error ? (
            <>
              <strong>AI chwilowo nie odpowiada.</strong> {error.message} Twoja praca jest zapisana w tej przeglądarce.
            </>
          ) : (
            <>
              <strong>Brak połączenia ze stroną.</strong> Sprawdź internet. Twoja praca jest zapisana w tej przeglądarce.
            </>
          )}
        </div>
      );
    default:
      return (
        <div role="note" data-testid="ai-mode" className={warn}>
          <strong>Tryb próbny: treści to szablony, nie prawdziwe AI.</strong> Sprawdzisz tu przebieg pracy, ale nie jakość
          treści.
        </div>
      );
  }
}
