"use client";

import Link from "next/link";
import { useAiState } from "@/lib/ai/status";

/**
 * Czy treści pisze prawdziwe AI. Gdy wszystko działa, nie zajmuje miejsca na ekranie: mówi o tym czytnikom ekranu,
 * a wzrokowo jedna linia na dole strony startowej. Pasek pojawia się tylko wtedy, gdy nauczyciel powinien
 * o czymś wiedzieć albo coś zrobić; żółty, gdy ruch należy do nauczyciela.
 */
export function AiModeBanner() {
  const { mode, error } = useAiState();
  switch (mode) {
    case "checking":
      return (
        <div role="status" data-testid="ai-mode" className="sr-only">
          Sprawdzam, czy działa prawdziwe AI…
        </div>
      );
    case "real":
      return (
        <div role="note" data-testid="ai-mode" className="sr-only">
          Prawdziwe AI jest włączone. Każdą propozycję i tak sprawdzasz Ty.
        </div>
      );
    case "needs-code":
      return (
        <div role="note" data-testid="ai-mode" className="notice notice-lamp">
          <strong>Prawdziwe AI czeka na kod dostępu.</strong> Wpisz go w{" "}
          <Link href="/profil#ai" className="font-bold underline">
            Profilu
          </Link>
          . Do tego czasu AI nie przygotuje propozycji.
        </div>
      );
    case "offline":
      return (
        <div role="note" data-testid="ai-mode" className="notice notice-danger">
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
        <div role="note" data-testid="ai-mode" className="notice">
          <strong>Tryb próbny: treści to szablony, nie prawdziwe AI.</strong> Sprawdzisz tu przebieg pracy, ale nie jakość
          treści.
        </div>
      );
  }
}
