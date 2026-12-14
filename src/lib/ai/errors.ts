/**
 * Błędy AI widoczne dla nauczyciela.
 *
 * Zasada: żadne zapytanie do AI nie gaśnie po cichu. Interfejs pokazuje komunikat po polsku
 * i przycisk „Spróbuj jeszcze raz”, a dotychczasowa praca nauczyciela zostaje nietknięta.
 * Prawdziwy dostawca (krok 4) zamienia awarie sieci, limitów i formatu na AIError.
 */
export type AIErrorKind = "network" | "limit" | "format" | "unknown" | "access" | "config" | "budget";

const MESSAGES: Record<AIErrorKind, string> = {
  network: "Brak połączenia z AI. Sprawdź internet i spróbuj jeszcze raz.",
  limit: "AI dostało za dużo zapytań naraz. Odczekaj chwilę i spróbuj jeszcze raz.",
  format: "AI odpowiedziało w złym formacie, więc tej odpowiedzi nie pokazuję. Spróbuj jeszcze raz.",
  unknown: "AI nie odpowiedziało. Twoja praca jest zapisana, spróbuj jeszcze raz.",
  access: "Kod dostępu do AI jest zły albo go brakuje. Wpisz go w Profilu.",
  config: "Prawdziwe AI nie jest jeszcze ustawione na serwerze. Do tego czasu działa tryb próbny.",
  budget: "Dzisiejszy limit wydatków na AI się wyczerpał. Twoja praca jest zapisana; AI wróci jutro.",
};

/** Rodzaje błędów, które może zgłosić serwer (do sprawdzania odpowiedzi trasy /api/ai). */
export const AI_ERROR_KINDS = Object.keys(MESSAGES) as AIErrorKind[];

/** Domyślny komunikat dla rodzaju błędu. */
export const aiErrorText = (kind: AIErrorKind) => MESSAGES[kind];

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

type DebugStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Zużywa jedną sztukę z licznika w localStorage. Zwraca true, gdy licznik był dodatni. */
function takeDebugCount(storage: DebugStorage | undefined, key: string): boolean {
  if (!storage) return false;
  const left = Number(storage.getItem(key));
  if (!Number.isFinite(left) || left < 1) return false;
  if (left === 1) storage.removeItem(key);
  else storage.setItem(key, String(left - 1));
  return true;
}

/**
 * Klucz w localStorage do ręcznego i automatycznego sprawdzania obsługi błędów:
 * liczba kolejnych zapytań, które udawane AI ma oblać (np. "1" albo "2").
 */
export const DEBUG_FAIL_KEY = "np.debug.aiFail";

/** Zużywa jedną zaplanowaną awarię. Zwraca true, gdy to zapytanie ma się nie udać. */
export const takeDebugFailure = (storage: DebugStorage | undefined) => takeDebugCount(storage, DEBUG_FAIL_KEY);

/**
 * Klucz w localStorage do sprawdzania pętli poprawek (lib/ai/autofix.ts) bez prawdziwego modelu:
 * liczba kolejnych scen, których pierwszą wersję udawane AI ma napisać niedbale (z błędem,
 * który złapie parser albo strażnik prawdy). Prośby o poprawkę tego licznika nie zużywają.
 */
export const DEBUG_SLOPPY_KEY = "np.debug.aiSloppy";

/** Zużywa jedną zaplanowaną niedbałą wersję. Zwraca true, gdy ta scena ma wyjść z błędem. */
export const takeDebugSloppy = (storage: DebugStorage | undefined) => takeDebugCount(storage, DEBUG_SLOPPY_KEY);
