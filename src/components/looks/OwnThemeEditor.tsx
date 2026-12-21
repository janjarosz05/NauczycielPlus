"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { ThemeProvider } from "@/components/looks/ThemeContext";
import { CoverPreview, SlidePreview } from "@/components/slides/SlidePreview";
import { ScenePlayer } from "@/components/video/ScenePlayer";
import type { SceneSpec } from "@/lib/animation/scene";
import { normalizeHex } from "@/lib/color";
import { plural } from "@/lib/pl";
import {
  BASE_KEYS,
  BASE_LABELS,
  baseOf,
  CSS_FONT,
  DECO_LABELS,
  FONT_LABELS,
  MAX_THEME_NAME,
  ownThemeProblems,
  ownToTheme,
  proposeFix,
  SLIDE_DECOS,
  THEME_FONTS,
  THEMES,
  type BaseKey,
  type OwnTheme,
} from "@/lib/themes";

/** Przykładowe sceny do podglądu: widać na nich prawie wszystkie kolory motywu. */
const SAMPLE_SLIDE = {
  title: "Slajd z treścią",
  bullets: ["Zwykły tekst na tle", "Tytuł i ozdoba w kolorach motywu", "Tak samo wygląda plik PowerPoint"],
};
const SAMPLE_STEPS: SceneSpec[] = [
  {
    kind: "kroki",
    duration: 8,
    title: "Rozwiązujemy równanie",
    steps: [{ text: "2x + 3 = 11" }, { text: "2x = 8", note: "odejmuję 3 od obu stron" }, { text: "x = 4", note: "dzielę przez 2" }],
    caption: "Tak wygląda napis na dole sceny.",
  },
];
const SAMPLE_QUESTION: SceneSpec[] = [{ kind: "pytanie", duration: 8, question: "Ile to jest 3 · 4?", options: ["7", "12", "34"], answer: 1 }];

/** Pełny kod koloru (#RRGGBB albo RRGGBB). Krótkie zapisy (#abc) przyjmujemy dopiero po wyjściu z pola. */
const fullHex = (v: string) => (/^#?[0-9a-f]{6}$/i.test(v.trim()) ? normalizeHex(v) : null);

function ColorField({ k, value, flagged, onChange }: { k: BaseKey; value: string; flagged: boolean; onChange: (hex: string) => void }) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const { label, hint } = BASE_LABELS[k];
  const invalid = typed !== null && !normalizeHex(typed);
  return (
    <div className="flex items-center gap-3" data-color-field={k}>
      <input
        id={id}
        type="color"
        className="h-10 w-12 shrink-0 cursor-pointer rounded border border-border bg-card p-0.5"
        value={value.toLowerCase()}
        aria-describedby={`${id}-hint`}
        onChange={(e) => {
          const hex = normalizeHex(e.target.value);
          if (hex) onChange(hex);
        }}
      />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {flagged && <span className="ml-2 text-xs font-medium text-amber-700">do poprawy</span>}
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      </div>
      <input
        className="input max-w-28 font-mono uppercase"
        aria-label={`${label}, kod koloru`}
        aria-invalid={invalid}
        maxLength={7}
        spellCheck={false}
        value={typed ?? value}
        onChange={(e) => {
          setTyped(e.target.value);
          const hex = fullHex(e.target.value);
          if (hex) onChange(hex);
        }}
        onBlur={() => {
          const hex = typed !== null ? normalizeHex(typed) : null;
          if (hex) onChange(hex);
          setTyped(null);
        }}
      />
    </div>
  );
}

function Chip({ color }: { color: string }) {
  return <span className="inline-block h-3.5 w-3.5 rounded-sm border border-border align-[-2px]" style={{ background: color }} aria-hidden />;
}

interface Props {
  initial: OwnTheme;
  /** Nowy motyw czy zmiana zapisanego. */
  isNew: boolean;
  /** Nazwy, których nie można użyć (gotowe motywy i pozostałe własne). */
  takenNames: readonly string[];
  /** Ile materiałów używa tego motywu (przy zmianie zapisanego). */
  usedBy?: number;
  onSave: (theme: OwnTheme) => void;
  onCancel: () => void;
}

/**
 * Edytor własnego motywu: pięć kolorów, krój pisma i ozdoba slajdu, z podglądem slajdów i scen.
 * Czytelność sprawdzają te same reguły co gotowe motywy. Gdy coś nie przechodzi, edytor mówi co
 * i proponuje poprawkę, ale niczego nie zmienia sam: decyzja należy do nauczyciela.
 */
export function OwnThemeEditor({ initial, isNew, takenNames, usedBy = 0, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<OwnTheme>(initial);
  const [startFrom, setStartFrom] = useState("");
  const fontGroup = useId();
  const decoGroup = useId();

  const theme = useMemo(() => ownToTheme(draft), [draft]);
  const problems = useMemo(() => ownThemeProblems(draft.base), [draft.base]);
  const fix = useMemo(() => (problems.length ? proposeFix(draft.base) : null), [problems, draft.base]);
  const flagged = new Set(problems.map((p) => p.key));

  const name = draft.name.trim();
  const nameError = !name
    ? "Nadaj motywowi nazwę, żeby dało się go znaleźć na liście."
    : takenNames.some((n) => n.toLocaleLowerCase("pl") === name.toLocaleLowerCase("pl"))
      ? "Motyw o tej nazwie już jest. Wybierz inną nazwę."
      : "";

  const setBase = (k: BaseKey, hex: string) => setDraft((d) => ({ ...d, base: { ...d.base, [k]: hex } }));

  // Enter w polu edytora nie może wysłać całego formularza profilu.
  const stopEnter = (e: KeyboardEvent) => {
    if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
  };

  return (
    <section
      className="space-y-4 rounded-lg border-2 border-accent/40 bg-background p-4"
      aria-label={isNew ? "Nowy własny motyw" : `Zmiana motywu ${initial.name}`}
      data-testid="own-theme-editor"
      onKeyDown={stopEnter}
    >
      <div>
        <h3 className="font-medium">{isNew ? "Nowy własny motyw" : `Zmiana motywu „${initial.name}”`}</h3>
        <p className="text-sm text-muted">
          Wybierasz pięć kolorów, krój pisma i ozdobę slajdu. Resztę (tła kart, podpisy, kolor poprawnej odpowiedzi,
          napisy na kolorach) dobiera aplikacja i sprawdza czytelność tak samo jak w gotowych motywach.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Nazwa motywu</span>
            <input
              className="input"
              value={draft.name}
              maxLength={MAX_THEME_NAME}
              placeholder="np. Barwy szkoły"
              aria-invalid={!!nameError && draft.name !== ""}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium">Weź kolory z gotowego motywu</span>
            <select
              className="input"
              value={startFrom}
              onChange={(e) => {
                const t = THEMES.find((x) => x.id === e.target.value);
                setStartFrom("");
                if (t) setDraft((d) => ({ ...d, base: baseOf(t), font: t.font, deco: t.deco }));
              }}
            >
              <option value="">wybierz, żeby zacząć od jego kolorów…</option>
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-3">
            {BASE_KEYS.map((k) => (
              <ColorField key={k} k={k} value={draft.base[k]} flagged={flagged.has(k)} onChange={(hex) => setBase(k, hex)} />
            ))}
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Krój pisma slajdów</legend>
            <div className="flex flex-wrap gap-2">
              {THEME_FONTS.map((f) => (
                <label
                  key={f}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-sm has-checked:border-accent has-checked:font-medium has-focus-visible:ring-2 has-focus-visible:ring-accent"
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={fontGroup}
                    checked={draft.font === f}
                    onChange={() => setDraft((d) => ({ ...d, font: f }))}
                  />
                  <span className="text-lg leading-none" style={{ fontFamily: CSS_FONT[f] }} aria-hidden>
                    Aa
                  </span>
                  {FONT_LABELS[f]}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted">Filmiki mają jeden krój we wszystkich motywach, bo na nim opiera się kontrola, czy tekst mieści się w kadrze.</p>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Ozdoba slajdu z treścią</legend>
            <div className="flex flex-wrap gap-2">
              {SLIDE_DECOS.map((deco) => (
                <label
                  key={deco}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-sm has-checked:border-accent has-checked:font-medium has-focus-visible:ring-2 has-focus-visible:ring-accent"
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={decoGroup}
                    checked={draft.deco === deco}
                    onChange={() => setDraft((d) => ({ ...d, deco }))}
                  />
                  {DECO_LABELS[deco]}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <ThemeProvider theme={theme}>
          <div className="space-y-3" data-testid="own-theme-preview">
            <p className="text-sm font-medium">Podgląd</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <CoverPreview title={name || "Tytuł lekcji"} subtitle="Przedmiot · klasa" />
              <SlidePreview draft={SAMPLE_SLIDE} />
              <ScenePlayer scenes={SAMPLE_STEPS} label="Przykładowa scena filmiku z krokami w tym motywie" />
              <ScenePlayer scenes={SAMPLE_QUESTION} label="Przykładowa scena filmiku z pytaniem w tym motywie" />
            </div>
          </div>
        </ThemeProvider>
      </div>

      {problems.length > 0 && (
        <div className="space-y-2 rounded-md border border-amber-500 p-3 text-sm" role="status" data-testid="own-theme-problems">
          <p className="font-medium text-amber-700">Te kolory byłyby słabo czytelne, więc motywu nie da się jeszcze zapisać.</p>
          <ul className="list-disc space-y-1 pl-5">
            {problems.map((p) => (
              <li key={p.key}>{p.text}</li>
            ))}
          </ul>
          {fix && (
            <div className="space-y-2 border-t border-border pt-2" data-testid="own-theme-fix">
              <p>Propozycja: te same odcienie, tylko inna jasność.</p>
              <ul className="space-y-1">
                {BASE_KEYS.filter((k) => fix[k] !== draft.base[k]).map((k) => (
                  <li key={k} className="font-mono text-xs">
                    <span className="font-sans text-sm">{BASE_LABELS[k].label}:</span> <Chip color={draft.base[k]} /> {draft.base[k]} →{" "}
                    <Chip color={fix[k]} /> {fix[k]}
                  </li>
                ))}
              </ul>
              <button type="button" className="btn" onClick={() => setDraft((d) => ({ ...d, base: fix }))}>
                Użyj propozycji
              </button>
            </div>
          )}
        </div>
      )}
      {nameError && (
        <p className={`text-sm ${name ? "text-red-600" : "text-muted"}`} data-testid="own-theme-name-error">
          {nameError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-primary"
          disabled={problems.length > 0 || !!nameError}
          onClick={() => onSave({ ...draft, name })}
        >
          Zapisz motyw
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Anuluj
        </button>
        {!isNew && usedBy > 0 && (
          <span className="text-sm text-muted">
            Zmiana obejmie też {usedBy} {plural(usedBy, "materiał", "materiały", "materiałów")} w tym motywie.
          </span>
        )}
      </div>
    </section>
  );
}
