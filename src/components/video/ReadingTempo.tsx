import { codeNumber } from "@/lib/animation/code";
import { READING, readingTempo, tempoText } from "@/lib/animation/reading";
import { LIMITS, type SceneSpec } from "@/lib/animation/scene";
import { plural } from "@/lib/pl";

/**
 * Tempo czytania sceny. Gdy tekstu jest za dużo na czas sceny, mówi o tym i podpowiada,
 * ile sekund wystarczy. Niczego nie blokuje: decyzję podejmuje nauczyciel.
 */
export function ReadingTempo({ scene, showOk = false }: { scene: SceneSpec; showOk?: boolean }) {
  const t = readingTempo(scene);
  const counted = `${t.words} ${plural(t.words, "słowo", "słowa", "słów")} w ${codeNumber(scene.duration)} s`;
  if (!t.tooFast) {
    if (!showOk) return null;
    return (
      <p className="text-muted" data-testid="reading-tempo">
        Tempo czytania: {tempoText(t.perSecond)} ({counted}).
      </p>
    );
  }
  const fix =
    t.minSeconds <= LIMITS.maxDuration
      ? `Daj tej scenie co najmniej ${codeNumber(t.minSeconds)} s (linia „czas:”) albo skróć tekst.`
      : `Nawet ${LIMITS.maxDuration} s to za mało: skróć tekst albo podziel go na dwie sceny.`;
  return (
    <p className="rounded-md bg-background p-2 text-amber-700" data-testid="reading-tempo">
      <strong>Za szybko do czytania:</strong> {counted}, czyli {tempoText(t.perSecond)}. Uczniowie wygodnie czytają
      najwyżej {codeNumber(READING.max)} słowa na sekundę. {fix}
    </p>
  );
}
