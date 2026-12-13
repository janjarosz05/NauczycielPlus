/**
 * Błędy AI widoczne dla nauczyciela.
 *
 * Zasada: żadne zapytanie do AI nie gaśnie po cichu. Interfejs pokazuje komunikat po polsku
 * i przycisk „Spróbuj jeszcze raz”, a dotychczasowa praca nauczyciela zostaje nietknięta.
 * Prawdziwy dostawca (krok 4) zamienia awarie sieci, limitów i formatu na AIError.
 */
export type AIErrorKind = "network" | "limit" | "format" | "unknown";

const MESSAGES: Record<AIErrorKind, string> = {
  network: "Brak połączenia z AI. Sprawdź internet i spróbuj jeszcze raz.",
  limit: "AI dostało za dużo zapytań naraz. Odczekaj chwilę i spróbuj jeszcze raz.",
  format: "AI odpowiedziało w złym formacie, więc tej odpowiedzi nie pokazuję. Spróbuj jeszcze raz.",
  unknown: "AI nie odpowiedziało. Twoja praca jest zapisana, spróbuj jeszcze raz.",
};

export class AIError extends Error {
  readonly kind: AIErrorKind;

  constructor(kind: AIErrorKind, message: string = MESSAGES[kind]) {
    super(message);
    this.name = "AIError";
    this.kind = kind;
  }
}

/** Komunikat dla nauczyciela: zawsze po polsku i bez szczegółów technicznych. */
export function aiErrorMessage(err: unknown): string {
  return err instanceof AIError ? err.message : MESSAGES.unknown;
}

/**
 * Klucz w localStorage do ręcznego i automatycznego sprawdzania obsługi błędów:
 * liczba kolejnych zapytań, które udawane AI ma oblać (np. "1" albo "2").
 */
export const DEBUG_FAIL_KEY = "np.debug.aiFail";

type DebugStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Zużywa jedną zaplanowaną awarię. Zwraca true, gdy to zapytanie ma się nie udać. */
export function takeDebugFailure(storage: DebugStorage | undefined): boolean {
  if (!storage) return false;
  const left = Number(storage.getItem(DEBUG_FAIL_KEY));
  if (!Number.isFinite(left) || left < 1) return false;
  if (left === 1) storage.removeItem(DEBUG_FAIL_KEY);
  else storage.setItem(DEBUG_FAIL_KEY, String(left - 1));
  return true;
}
