import { Fold } from "@/components/Fold";
import { NumberField } from "@/components/NumberField";
import { ProfilePart } from "@/components/profile/ProfilePart";
import { DEFAULT_GRADE_SCALE, MAX_GRADES, scaleProblems, type GradeStep } from "@/lib/exams/grades";
import { plural } from "@/lib/pl";
import { TASK_TYPE_LABELS, type TaskType, type TeacherProfile } from "@/lib/types";

export function GradingPart({ p, update }: { p: TeacherProfile; update: (patch: Partial<TeacherProfile>) => void }) {
  const toggleType = (t: TaskType) =>
    update({ taskTypes: p.taskTypes.includes(t) ? p.taskTypes.filter((x) => x !== t) : [...p.taskTypes, t] });

  return (
    <ProfilePart id="ocenianie" title="Jak oceniasz">
      <fieldset className="profile-group">
        <legend>Typy zadań, których używasz najczęściej</legend>
        <div className="choices">
          {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
            <label key={t} className="choice">
              <input type="checkbox" checked={p.taskTypes.includes(t)} onChange={() => toggleType(t)} />
              {TASK_TYPE_LABELS[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <GradeScale scale={p.gradeScale} onChange={(gradeScale) => update({ gradeScale })} />
    </ProfilePart>
  );
}

function GradeScale({ scale, onChange }: { scale: GradeStep[]; onChange: (next: GradeStep[]) => void }) {
  const errors = scaleProblems(scale);
  const setGrade = (i: number, patch: Partial<GradeStep>) => onChange(scale.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const addGrade = () => onChange([...scale, { label: "", from: Math.min(100, (scale.at(-1)?.from ?? 0) + 10) }]);
  // Najniższa ocena zawsze zaczyna się od 0%.
  const removeGrade = (i: number) => onChange(scale.filter((_, j) => j !== i).map((g, j) => (j === 0 ? { ...g, from: 0 } : g)));

  return (
    <Fold
      title="Skala ocen"
      hint={errors.length > 0 ? "do poprawki" : `${scale.length} ${plural(scale.length, "ocena", "oceny", "ocen")}, w kluczu odpowiedzi`}
      open={errors.length > 0}
      testId="profile-grades"
    >
      <fieldset className="space-y-2" data-testid="grade-scale">
        <legend className="sr-only">Skala ocen</legend>
        <p className="profile-lead">
          Te progi to tylko przykład. Wpisz te ze statutu swojej szkoły albo własne oceny (np. „zal.” i „nzal.”).
        </p>
        {scale.map((g, i) => (
          <div key={i} className="grade-row" data-testid="grade-row">
            <input
              autoComplete="off"
              className="input"
              aria-label={`Nazwa oceny ${i + 1}`}
              placeholder="nazwa oceny"
              value={g.label}
              onChange={(e) => setGrade(i, { label: e.target.value })}
            />
            <span className="text-muted">od</span>
            {i === 0 ? (
              <span className="px-3.5 tabular-nums" data-tip="Najniższa ocena zaczyna się od zera">
                0
              </span>
            ) : (
              <NumberField
                min={0}
                max={100}
                integer={false}
                className="input tabular-nums"
                aria-label={`Próg oceny ${i + 1} w procentach`}
                value={g.from}
                onChange={(n) => setGrade(i, { from: n ?? g.from })}
              />
            )}
            <span className="text-muted">%</span>
            <button
              type="button"
              className="btn btn-icon"
              aria-label={`Usuń ocenę ${i + 1}`}
              disabled={scale.length <= 2}
              onClick={() => removeGrade(i)}
            >
              ✕
            </button>
          </div>
        ))}
        {errors.map((message) => (
          <p key={message} className="grade-error" data-testid="grade-error">
            {message}
          </p>
        ))}
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="btn" disabled={scale.length >= MAX_GRADES} onClick={addGrade}>
            + Dodaj ocenę
          </button>
          <button type="button" className="btn" onClick={() => onChange(DEFAULT_GRADE_SCALE)}>
            Przywróć przykładową skalę
          </button>
        </div>
      </fieldset>
    </Fold>
  );
}
