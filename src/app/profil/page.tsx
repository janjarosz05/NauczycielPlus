"use client";

import { useState } from "react";
import { AiAccessPanel } from "@/components/AiAccessPanel";
import { Fold } from "@/components/Fold";
import { BackupPanel } from "@/components/BackupPanel";
import { OwnThemes } from "@/components/looks/OwnThemes";
import { SheetStylePicker } from "@/components/looks/SheetStylePicker";
import { ThemePicker } from "@/components/looks/ThemePicker";
import { NumberField } from "@/components/NumberField";
import { DEFAULT_GRADE_SCALE, MAX_GRADES, scaleProblems, type GradeStep } from "@/lib/exams/grades";
import { sheetStyleOf } from "@/lib/export/sheetStyle";
import { plural } from "@/lib/pl";
import { usePresentations } from "@/lib/presentations/store";
import { profileOwnThemes, useProfile } from "@/lib/profile";
import { DEFAULT_THEME_ID, themeOf, type OwnTheme } from "@/lib/themes";
import { STYLE_LABELS, TASK_TYPE_LABELS, type Style, type TaskType, type TeacherProfile } from "@/lib/types";
import { useVideos } from "@/lib/videos/store";
import { useVideosShown, useVideosSwitch } from "@/lib/videos/visible";

export default function ProfilPage() {
  const [saved, save] = useProfile();
  /** Niezapisany szkic: tylko wtedy, gdy skala ocen ma błąd. Poza tym każda zmiana zapisuje się od razu. */
  const [form, setForm] = useState<TeacherProfile | null>(null);
  const presentations = usePresentations();
  const videos = useVideos();
  const [videosOn, setVideosOn] = useVideosSwitch();
  const videosShown = useVideosShown();
  const p = form ?? saved;
  const own = profileOwnThemes(p);

  const update = (patch: Partial<TeacherProfile>) => {
    const next = { ...p, ...patch };
    if (scaleProblems(next.gradeScale).length > 0) {
      setForm(next);
      return;
    }
    save(next);
    setForm(null);
  };

  const toggleType = (t: TaskType) =>
    update({ taskTypes: p.taskTypes.includes(t) ? p.taskTypes.filter((x) => x !== t) : [...p.taskTypes, t] });

  const scale = p.gradeScale;
  const gradeErrors = scaleProblems(scale);
  const setGrade = (i: number, patch: Partial<GradeStep>) =>
    update({ gradeScale: scale.map((g, j) => (j === i ? { ...g, ...patch } : g)) });
  const addGrade = () => update({ gradeScale: [...scale, { label: "", from: Math.min(100, (scale.at(-1)?.from ?? 0) + 10) }] });
  const removeGrade = (i: number) => {
    const rest = scale.filter((_, j) => j !== i);
    // Najniższa ocena zawsze zaczyna się od 0%.
    update({ gradeScale: rest.map((g, j) => (j === 0 ? { ...g, from: 0 } : g)) });
  };

  const usage = (id: string) => presentations.filter((x) => x.theme === id).length + videos.filter((x) => x.theme === id).length;

  /**
   * Własne motywy zapisują się od razu, nawet gdy reszta profilu czeka na poprawkę skali ocen,
   * bo materiały mogą już ich używać. Szkic reszty profilu zostaje szkicem.
   */
  const storeOwnThemes = (ownThemes: OwnTheme[], removed?: string) => {
    const apply = (x: TeacherProfile): TeacherProfile => ({
      ...x,
      ownThemes,
      theme: removed && x.theme === removed ? DEFAULT_THEME_ID : x.theme,
    });
    save(apply(saved));
    if (form) setForm(apply(form));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mój profil</h1>
        <p className="text-sm text-muted" role="status" data-testid="profile-saved">
          {form
            ? "Zmiany czekają na poprawkę skali ocen. Zapiszą się, gdy skala będzie poprawna."
            : "AI bierze te ustawienia pod uwagę przy każdej propozycji. Zmiany zapisują się same, tylko w tej przeglądarce."}
        </p>
      </div>

      <section className="space-y-4 rounded-lg border border-border bg-card p-4" aria-label="O Tobie">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Jak się do Ciebie zwracać?</span>
          <input className="input" value={p.name} onChange={(e) => update({ name: e.target.value })} placeholder="np. Pani Anna" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Przedmiot</span>
            <input className="input" value={p.subject} onChange={(e) => update({ subject: e.target.value })} placeholder="np. biologia" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Poziom / klasa</span>
            <input className="input" value={p.level} onChange={(e) => update({ level: e.target.value })} placeholder="np. 7 klasa SP, 2 LO rozszerzenie" />
          </label>
        </div>
      </section>

      <Fold
        title="Jak AI ma pisać"
        hint={`${STYLE_LABELS[p.style]} · ${p.taskTypes.map((t) => TASK_TYPE_LABELS[t].replace(/ \(.*\)$/, "").toLowerCase()).join(", ") || "brak typów zadań"}`}
        testId="profile-ai-style"
      >
        <label className="block space-y-1">
          <span className="text-sm font-medium">Styl języka</span>
          <select className="input" value={p.style} onChange={(e) => update({ style: e.target.value as Style })}>
            {(Object.keys(STYLE_LABELS) as Style[]).map((s) => (
              <option key={s} value={s}>{STYLE_LABELS[s]}</option>
            ))}
          </select>
        </label>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Typy zadań, których używasz najczęściej</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
              <label key={t} className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-sm">
                <input type="checkbox" checked={p.taskTypes.includes(t)} onChange={() => toggleType(t)} />
                {TASK_TYPE_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block space-y-1">
          <span className="text-sm font-medium">Wskazówki dla AI</span>
          <textarea
            className="input min-h-24"
            value={p.notes}
            onChange={(e) => update({ notes: e.target.value })}
            placeholder="np. unikaj pytań podchwytliwych, używaj przykładów z życia uczniów"
          />
        </label>
      </Fold>

      <Fold
        title="Skala ocen"
        hint={gradeErrors.length > 0 ? "do poprawki" : `${scale.length} ${plural(scale.length, "ocena", "oceny", "ocen")}, w kluczu odpowiedzi`}
        open={gradeErrors.length > 0}
        testId="profile-grades"
      >
        <fieldset className="space-y-2" data-testid="grade-scale">
          <legend className="sr-only">Skala ocen</legend>
          <p className="text-sm text-muted">
            Progi procentowe do klucza odpowiedzi. Te na start to tylko przykład: wpisz progi ze statutu swojej szkoły
            albo własne oceny (np. „zal.” i „nzal.”). Aplikacja przeliczy je na punkty każdej klasówki.
          </p>
          {scale.map((g, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm" data-testid="grade-row">
              <input
                className="input max-w-64"
                aria-label={`Nazwa oceny ${i + 1}`}
                placeholder="nazwa oceny"
                value={g.label}
                onChange={(e) => setGrade(i, { label: e.target.value })}
              />
              <span className="text-muted">od</span>
              {i === 0 ? (
                <span className="w-20 px-3 tabular-nums" title="Najniższa ocena zaczyna się od zera">0</span>
              ) : (
                <NumberField
                  min={0}
                  max={100}
                  integer={false}
                  className="input max-w-20"
                  aria-label={`Próg oceny ${i + 1} w procentach`}
                  value={g.from}
                  onChange={(n) => setGrade(i, { from: n ?? g.from })}
                />
              )}
              <span className="text-muted">%</span>
              <button
                type="button"
                className="btn"
                aria-label={`Usuń ocenę ${i + 1}`}
                disabled={scale.length <= 2}
                onClick={() => removeGrade(i)}
              >
                ✕
              </button>
            </div>
          ))}
          {gradeErrors.map((message) => (
            <p key={message} className="text-sm text-red-600" data-testid="grade-error">
              {message}
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={scale.length >= MAX_GRADES} onClick={addGrade}>
              + Dodaj ocenę
            </button>
            <button type="button" className="btn" onClick={() => update({ gradeScale: DEFAULT_GRADE_SCALE })}>
              Przywróć przykładową skalę
            </button>
          </div>
        </fieldset>
      </Fold>

      <Fold
        title="Wygląd materiałów"
        hint={`motyw ${themeOf(p.theme, own).name} · wydruk ${sheetStyleOf(p.sheetStyle).name.toLowerCase()}`}
        testId="looks"
      >
        <p className="text-sm text-muted">
          Tak będą wyglądać nowe materiały. Przy każdej {videosShown ? "prezentacji, filmiku i klasówce" : "prezentacji i klasówce"} możesz
          wybrać inny wygląd, a ten wybór zostaje tylko przy niej.
        </p>
        <ThemePicker label={videosShown ? "Motyw prezentacji i filmików" : "Motyw prezentacji"} value={p.theme} own={own} onChange={(theme) => update({ theme })} />
        <OwnThemes
          themes={p.ownThemes}
          startFrom={themeOf(p.theme, own)}
          defaultId={p.theme}
          usage={usage}
          onStore={storeOwnThemes}
        />
        <SheetStylePicker label="Styl wydruku klasówek" value={p.sheetStyle} onChange={(sheetStyle) => update({ sheetStyle })} />
      </Fold>

      <Fold
        title="Filmiki"
        hint={videos.length > 0 ? "widoczne, bo masz już filmik" : videosOn ? "włączone" : "ukryte"}
        testId="profile-videos"
      >
        <p className="text-sm text-muted">
          Filmik to krótka animacja ze scenami (wykres, oś czasu, quiz), zapisywana do MP4. To najbardziej techniczna
          część aplikacji, dlatego na start jest schowana. Klasówki i prezentacje działają bez niej.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={videosOn || videos.length > 0}
            disabled={videos.length > 0}
            onChange={(e) => setVideosOn(e.target.checked)}
          />
          Pokazuj filmiki w menu i na stronie startowej
        </label>
        {videos.length > 0 && (
          <p className="text-sm text-muted">Masz już filmik, więc zostają widoczne, żeby nie zniknął z menu.</p>
        )}
      </Fold>

      <AiAccessPanel />
      <BackupPanel />
    </div>
  );
}
