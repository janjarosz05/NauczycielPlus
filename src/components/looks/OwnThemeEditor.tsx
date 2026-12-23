"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { ColorPicker } from "@/components/controls/ColorPicker";
import { Select } from "@/components/controls/Select";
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

/** Pod każdym kolorem czekają te, których w tej samej roli używają gotowe motywy. */
const READY = Object.fromEntries(
  BASE_KEYS.map((k) => [k, [...new Set(THEMES.map((t) => baseOf(t)[k].toUpperCase()))].slice(0, 12)]),
) as Record<BaseKey, string[]>;

/** Pełny kod koloru (#RRGGBB albo RRGGBB). Krótkie zapisy (#abc) przyjmujemy dopiero po wyjściu z pola. */
const fullHex = (v: string) => (/^#?[0-9a-f]{6}$/i.test(v.trim()) ? normalizeHex(v) : null);

function ColorField({ k, value, flagged, onChange }: { k: BaseKey; value: string; flagged: boolean; onChange: (hex: string) => void }) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const { label, hint } = BASE_LABELS[k];
  const invalid = typed !== null && !normalizeHex(typed);
  return (
    <div className="color-field" data-color-field={k}>
      <ColorPicker id={id} label={label} value={value} ready={READY[k]} aria-describedby={`${id}-hint`} onChange={onChange} />
      <div className="min-w-0">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {flagged && <span className="ml-2 text-sm font-semibold text-warn">do poprawy</span>}
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      </div>
      <input
        autoComplete="off"
        className="input font-mono uppercase"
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
  const [scenes, setScenes] = useState(false);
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
      className="own-editor"
      aria-label={isNew ? "Nowy własny motyw" : `Zmiana motywu ${initial.name}`}
      data-testid="own-theme-editor"
      onKeyDown={stopEnter}
    >
      <h3>{isNew ? "Nowy własny motyw" : `Zmiana motywu „${initial.name}”`}</h3>

      <div className="own-editor-cols">
        <div className="own-editor-fields">
          <label className="profile-field">
            <span>Nazwa motywu</span>
            <input
              autoComplete="off"
              className="input"
              value={draft.name}
              maxLength={MAX_THEME_NAME}
              placeholder="np. Barwy szkoły"
              aria-invalid={!!nameError && draft.name !== ""}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            />
          </label>

          <div className="profile-field">
            <label htmlFor={`${fontGroup}-from`}>Weź kolory z gotowego motywu</label>
            <Select
              id={`${fontGroup}-from`}
              value={null}
              placeholder="Wybierz motyw"
              options={THEMES.map((t) => ({ value: t.id, label: t.name }))}
              onChange={(from) => {
                const t = THEMES.find((x) => x.id === from);
                if (t) setDraft((d) => ({ ...d, base: baseOf(t), font: t.font, deco: t.deco }));
              }}
            />
          </div>

          <div className="space-y-3">
            {BASE_KEYS.map((k) => (
              <ColorField key={k} k={k} value={draft.base[k]} flagged={flagged.has(k)} onChange={(hex) => setBase(k, hex)} />
            ))}
            <p className="looks-note">Pozostałe kolory dobiera aplikacja i sprawdza, czy wszystko da się przeczytać.</p>
          </div>

          {problems.length > 0 && (
            <div className="own-problems" role="status" data-testid="own-theme-problems">
              <p className="font-semibold text-warn">! Te kolory byłyby słabo czytelne, więc motywu nie da się jeszcze zapisać.</p>
              <ul className="list-disc space-y-1 pl-5">
                {problems.map((p) => (
                  <li key={p.key}>{p.text}</li>
                ))}
              </ul>
              {fix && (
                <div className="space-y-2" data-testid="own-theme-fix">
                  <p className="font-semibold">Propozycja: te same odcienie, tylko inna jasność.</p>
                  <ul className="space-y-1">
                    {BASE_KEYS.filter((k) => fix[k] !== draft.base[k]).map((k) => (
                      <li key={k} className="text-sm">
                        {BASE_LABELS[k].label}: <Chip color={draft.base[k]} /> <span className="font-mono">{draft.base[k]}</span> →{" "}
                        <Chip color={fix[k]} /> <span className="font-mono">{fix[k]}</span>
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

          <fieldset className="profile-group">
            <legend>Krój pisma slajdów</legend>
            <div className="choices">
              {THEME_FONTS.map((f) => (
                <label key={f} className="choice">
                  <input type="radio" name={fontGroup} checked={draft.font === f} onChange={() => setDraft((d) => ({ ...d, font: f }))} />
                  <span className="text-lg leading-none" style={{ fontFamily: CSS_FONT[f] }} aria-hidden>
                    Aa
                  </span>
                  {FONT_LABELS[f]}
                </label>
              ))}
            </div>
            <p className="looks-note">Filmiki mają zawsze ten sam krój, żeby tekst mieścił się w kadrze.</p>
          </fieldset>

          <fieldset className="profile-group">
            <legend>Ozdoba slajdu z treścią</legend>
            <div className="choices">
              {SLIDE_DECOS.map((deco) => (
                <label key={deco} className="choice">
                  <input type="radio" name={decoGroup} checked={draft.deco === deco} onChange={() => setDraft((d) => ({ ...d, deco }))} />
                  {DECO_LABELS[deco]}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <ThemeProvider theme={theme}>
          <div className="own-editor-preview" data-testid="own-theme-preview">
            <p className="font-semibold">Podgląd</p>
            <CoverPreview title={name || "Tytuł lekcji"} subtitle="Przedmiot · klasa" />
            <SlidePreview draft={SAMPLE_SLIDE} />
            {/* Sceny są wysokie, więc czekają zwinięte, żeby podgląd mieścił się obok pól. */}
            <details className="profile-more" onToggle={(e) => setScenes(e.currentTarget.open)}>
              <summary>Zobacz też sceny filmiku</summary>
              {scenes && (
                <div className="space-y-3">
                  <ScenePlayer scenes={SAMPLE_STEPS} label="Przykładowa scena filmiku z krokami w tym motywie" />
                  <ScenePlayer scenes={SAMPLE_QUESTION} label="Przykładowa scena filmiku z pytaniem w tym motywie" />
                </div>
              )}
            </details>
          </div>
        </ThemeProvider>
      </div>

      {nameError && (
        <p className={name ? "font-semibold text-danger" : "text-muted"} data-testid="own-theme-name-error">
          {nameError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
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
          <span className="looks-note">
            Zmiana obejmie też {usedBy} {plural(usedBy, "materiał", "materiały", "materiałów")} w tym motywie.
          </span>
        )}
      </div>
    </section>
  );
}
