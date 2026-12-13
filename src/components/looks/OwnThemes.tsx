"use client";

import { useState } from "react";
import { OwnThemeEditor } from "@/components/looks/OwnThemeEditor";
import { Swatch } from "@/components/looks/ThemePicker";
import { newId } from "@/lib/collection";
import { plural } from "@/lib/pl";
import {
  baseOf,
  DEFAULT_THEME,
  MAX_OWN_THEMES,
  OWN_THEME_PREFIX,
  ownToTheme,
  THEMES,
  type OwnTheme,
  type Theme,
} from "@/lib/themes";

interface Props {
  themes: readonly OwnTheme[];
  /** Motyw, od którego zaczyna nowy własny motyw (zwykle motyw na start z profilu). */
  startFrom: Theme;
  /** Id motywu na start z profilu. */
  defaultId: string;
  /** Ile prezentacji i filmików ma dany motyw. */
  usage: (id: string) => number;
  /** Zapisuje listę własnych motywów. `removed`: id usuniętego motywu. */
  onStore: (list: OwnTheme[], removed?: string) => void;
}

/** Lista własnych motywów nauczyciela: dodawanie, zmiana i usuwanie. */
export function OwnThemes({ themes, startFrom, defaultId, usage, onStore }: Props) {
  const [editing, setEditing] = useState<{ theme: OwnTheme; isNew: boolean } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const full = themes.length >= MAX_OWN_THEMES;

  function startNew() {
    setConfirm(null);
    setMessage("");
    setEditing({
      isNew: true,
      theme: { id: `${OWN_THEME_PREFIX}${newId()}`, name: "", base: baseOf(startFrom), font: startFrom.font, deco: startFrom.deco },
    });
  }

  function saveTheme(t: OwnTheme) {
    const exists = themes.some((x) => x.id === t.id);
    onStore(exists ? themes.map((x) => (x.id === t.id ? t : x)) : [...themes, t]);
    setEditing(null);
    setMessage(
      exists
        ? `Zapisano zmiany w motywie „${t.name}”.`
        : `Zapisano motyw „${t.name}”. Wybierzesz go wyżej jako motyw na start albo przy konkretnej prezentacji i filmiku.`,
    );
  }

  function remove(t: OwnTheme) {
    onStore(
      themes.filter((x) => x.id !== t.id),
      t.id,
    );
    setConfirm(null);
    setMessage(`Usunięto motyw „${t.name}”.`);
  }

  const takenNames = (except?: string) => [...THEMES.map((t) => t.name), ...themes.filter((t) => t.id !== except).map((t) => t.name)];

  return (
    <div className="space-y-3" data-testid="own-themes">
      <div>
        <h3 className="text-sm font-medium">Własne motywy</h3>
        <p className="text-sm text-muted">
          Ułóż motyw z kolorów swojej szkoły albo przedmiotu. Pojawi się obok gotowych motywów w profilu, przy
          prezentacjach i przy filmikach.
        </p>
      </div>

      {themes.length > 0 && (
        <ul className="space-y-2">
          {themes.map((o) => {
            const used = usage(o.id);
            return (
              <li key={o.id} className="space-y-2 rounded-md border border-border bg-background p-2" data-own-theme={o.id}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="block w-28 shrink-0 rounded border border-border">
                    <Swatch theme={ownToTheme(o)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{o.name}</span>
                    <span className="block text-xs text-muted">
                      {used > 0 ? `Materiały w tym motywie: ${used}` : "Jeszcze żaden materiał nie ma tego motywu"}
                      {o.id === defaultId && ". To Twój motyw na start"}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Zmień motyw ${o.name}`}
                    onClick={() => {
                      setConfirm(null);
                      setMessage("");
                      setEditing({ theme: o, isNew: false });
                    }}
                  >
                    Zmień
                  </button>
                  <button type="button" className="btn" aria-label={`Usuń motyw ${o.name}`} onClick={() => setConfirm(o.id)}>
                    Usuń
                  </button>
                </div>
                {confirm === o.id && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border border-red-300 p-2 text-sm" role="alert">
                    <span className="flex-1">
                      Usunąć motyw „{o.name}”?
                      {used > 0 &&
                        ` ${used} ${plural(used, "materiał w tym motywie dostanie", "materiały w tym motywie dostaną", "materiałów w tym motywie dostanie")} motyw na start z profilu.`}
                      {o.id === defaultId && ` Motywem na start znów będzie „${DEFAULT_THEME.name}”.`}
                    </span>
                    <button type="button" className="btn text-red-600" onClick={() => remove(o)}>
                      Tak, usuń
                    </button>
                    <button type="button" className="btn" onClick={() => setConfirm(null)}>
                      Zostaw
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editing ? (
        <OwnThemeEditor
          key={editing.theme.id}
          initial={editing.theme}
          isNew={editing.isNew}
          takenNames={takenNames(editing.theme.id)}
          usedBy={usage(editing.theme.id)}
          onSave={saveTheme}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn" disabled={full} onClick={startNew}>
            + Ułóż własny motyw
          </button>
          {full && <span className="text-sm text-muted">Masz już {MAX_OWN_THEMES} własnych motywów. Usuń któryś, żeby dodać nowy.</span>}
        </div>
      )}
      {message && (
        <p className="text-sm text-accent" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
