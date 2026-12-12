/**
 * Wspólny kształt wyników „strażnika prawdy”: logiki, która sprawdza treść sceny
 * (rachunki, równania, kolejność dat, poprawność odpowiedzi w quizie), zanim nauczyciel ją zaakceptuje.
 *
 * Strażnik niczego nie poprawia i niczego nie blokuje. Mówi tylko, co sprawdził, co mu się nie zgadza
 * i czego nie umie sprawdzić. Decyzję podejmuje nauczyciel.
 */

export type CheckStatus = "ok" | "problem" | "unverified";

export interface Check {
  /**
   * ok: logika to sprawdziła i się zgadza.
   * problem: logika jest pewna, że coś się nie zgadza.
   * unverified: tego logika nie umie sprawdzić, więc musi to zrobić człowiek.
   */
  status: CheckStatus;
  /**
   * Którego elementu sceny dotyczy, tymi samymi nazwami co w silniku (render.ts):
   * "step:2", "event:1", "date:1", "option:3", "question", "answer", "point:0", "item:4", "title",
   * albo "scene", gdy dotyczy całej sceny. Numery liczone od 0.
   */
  ref: string;
  /** Jedno zdanie po polsku dla nauczyciela: przecinek dziesiętny, prawdziwy minus „−”, bez myślników „—”. */
  message: string;
}

/** Liczba dla nauczyciela: polski przecinek, prawdziwy minus, najwyżej 4 cyfry po przecinku. */
export function plNumber(n: number): string {
  const r = Math.round(n * 10000) / 10000;
  return String(Object.is(r, -0) ? 0 : r)
    .replace(".", ",")
    .replace("-", "−");
}
