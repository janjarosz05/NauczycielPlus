/**
 * Kontrola slajdu z układem: kolejność dat na osi, klucz pytania, pochodzenie cytatu i miejsce na tekst.
 * Jak przy scenach filmiku: mówi, co sprawdziła i czego nie umie, ale niczego nie poprawia i nie blokuje.
 */
import type { Check } from "../animation/checks";
import { checkChronology } from "../animation/dates";
import { checkQuiz } from "../animation/quizmath";
import type { Theme } from "../themes";
import type { SlideDraft } from "../types";
import { readSlide } from "./layouts";
import { overlap } from "./parts";
import { drawSlide, takenAreas } from "./shapes";

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** `context`: to, co nauczyciel sam wpisał o lekcji. Cytat, który tam jest, na pewno nie jest wymyślony przez AI. */
export function checkSlide(d: SlideDraft, theme: Theme, context = ""): Check[] {
  const b = readSlide(d);
  const out: Check[] = [];
  switch (b.layout) {
    case "os-czasu":
      out.push(...checkChronology(b.events), {
        status: "unverified",
        ref: "scene",
        message: "Czy daty pasują do wydarzeń, aplikacja nie wie. To sprawdź samodzielnie.",
      });
      break;
    case "pytanie":
      if (b.options.length && b.answer < 0) {
        out.push({ status: "unverified", ref: "answer", message: "Żadna odpowiedź nie jest zaznaczona jako poprawna. Zaznacz ją w edycji, a klucz trafi do notatek." });
      } else if (b.options.length) out.push(...checkQuiz(b));
      break;
    case "cytat": {
      const quote = letters(b.quote);
      out.push(
        quote && letters(context).includes(quote)
          ? { status: "ok", ref: "scene", message: "Ten cytat jest w kontekście wpisanym w ustawieniach prezentacji." }
          : { status: "unverified", ref: "scene", message: "Aplikacja nie wie, czy to prawdziwy cytat. AI potrafi zmyślić cytat, więc porównaj go ze źródłem." },
      );
      break;
    }
  }
  const drawing = drawSlide({ ...d, body: b }, theme);
  if (drawing.overflow) {
    out.push({ status: "problem", ref: "scene", message: "Tekstu jest za dużo na jeden slajd. Skróć go albo podziel na dwa slajdy." });
  }
  // Dołożony tekst albo ramka na literach slajdu. Lekkie zetknięcie nie przeszkadza w czytaniu.
  const taken = takenAreas(drawing);
  if (drawing.extras.some((e) => e.type === "box" && taken.some((t) => overlap(e, t) > 0.1))) {
    out.push({ status: "problem", ref: "scene", message: "Dołożony element zasłania treść slajdu. Przesuń go w wolne miejsce." });
  }
  return out;
}
