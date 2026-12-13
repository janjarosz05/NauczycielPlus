/**
 * Scena od AI pod automatyczną kontrolą: zanim nauczyciel zobaczy propozycję, sprawdza ją ta sama
 * logika, którą widzi potem na karcie sceny (parser, strażnik prawdy, tempo czytania, rodzaj ze
 * scenariusza). Gdy są uwagi, AI dostaje je raz do poprawki (lib/ai/autofix.ts).
 *
 * Kontrola łapie tylko to, co logika umie sprawdzić. Wiedzy w zwykłym tekście nie ocenia,
 * więc brak uwag nie znaczy, że scena jest prawdziwa: to nadal sprawdza nauczyciel.
 */
import { codeNumber, parseScene } from "../animation/code";
import { READING, readingTempo } from "../animation/reading";
import { LIMITS, SCENE_KINDS } from "../animation/scene";
import { checkScene } from "../animation/truth";
import { plural } from "../pl";
import type { SceneDraft, StoryboardDraft } from "../types";
import { withAutoFix, type AutoFixResult, type Issue } from "./autofix";
import type { AIProvider, ProposeSceneInput } from "./provider";

/** Uwagi automatycznej kontroli do kodu sceny. `item` to punkt scenariusza, dla którego AI ją pisze. */
export function inspectScene(code: string, item?: Pick<StoryboardDraft, "kind">): Issue[] {
  const parsed = parseScene(code);
  if (!parsed.ok) {
    return parsed.errors.map((e) => ({ severity: "form", message: e.line ? `Linia ${e.line}: ${e.message}` : e.message }));
  }
  const s = parsed.scene;
  const out: Issue[] = [];
  if (item && s.kind !== item.kind) {
    out.push({
      severity: "content",
      message: `Scenariusz przewiduje scenę rodzaju „${SCENE_KINDS[item.kind].label}”, a kod opisuje rodzaj „${SCENE_KINDS[s.kind].label}”.`,
    });
  }
  for (const c of checkScene(s)) if (c.status === "problem") out.push({ severity: "content", message: c.message });
  const tempo = readingTempo(s);
  if (tempo.tooFast) {
    const counted = `${tempo.words} ${plural(tempo.words, "słowo", "słowa", "słów")} w ${codeNumber(s.duration)} s`;
    const fix =
      tempo.minSeconds <= LIMITS.maxDuration
        ? `Daj scenie co najmniej ${codeNumber(tempo.minSeconds)} s albo skróć tekst.`
        : `Nawet ${LIMITS.maxDuration} s to za mało: skróć tekst.`;
    out.push({
      severity: "content",
      message: `Za szybko do czytania: ${counted}, a uczniowie wygodnie czytają najwyżej ${codeNumber(READING.max)} słowa na sekundę. ${fix}`,
    });
  }
  return out;
}

/**
 * Prosi AI o scenę i sprawdza ją. Przy uwagach AI poprawia raz, a nauczyciel dostaje lepszą z wersji
 * razem z raportem. Błąd pierwszej prośby leci dalej (interfejs pokaże „Spróbuj jeszcze raz”),
 * błąd prośby o poprawkę nie gubi pierwszej wersji.
 */
export function proposeCheckedScene(
  provider: Pick<AIProvider, "proposeScene">,
  input: ProposeSceneInput,
  opts: { onFixing?: (issues: Issue[]) => void } = {},
): Promise<AutoFixResult<SceneDraft>> {
  return withAutoFix({
    // Uwagi kontroli idą do AI tą samą drogą co odrzucenia nauczyciela, ale oznaczone `auto`.
    propose: (feedback) => provider.proposeScene({ ...input, rejected: [...(input.rejected ?? []), ...feedback] }),
    inspect: (draft) => inspectScene(draft.code, input.item),
    onFixing: opts.onFixing,
  });
}
