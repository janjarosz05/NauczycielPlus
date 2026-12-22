"use client";

import Link from "next/link";
import { useState } from "react";
import { Fold } from "@/components/Fold";
import { SheetStylePicker } from "@/components/looks/SheetStylePicker";
import * as ops from "@/lib/exams/ops";
import { downloadExam, type ExportFormat } from "@/lib/export/download";
import { buildSheet, gradeLines, gradeNote, type Group, type SheetVariant } from "@/lib/export/sheet";
import { plPoints, plural } from "@/lib/pl";
import type { Exam, TeacherProfile } from "@/lib/types";
import { GroupPanel } from "./GroupPanel";
import type { Up } from "./useGenerator";

/** Pliki do pobrania (arkusz, klucz, wersja dostosowana), a pod „Więcej opcji” grupy, styl wydruku i skala ocen. */
export function ExportPanel({ exam, profile, up }: { exam: Exam; profile: TeacherProfile; up: Up }) {
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState("");
  const s = ops.summary(exam);
  const withGrades = exam.gradesInKey !== false;
  const preview = buildSheet(exam, { gradeScale: profile.gradeScale, style: profile.sheetStyle });
  const groups: (Group | undefined)[] = exam.groupB ? ["A", "B"] : [undefined];

  async function run(group: Group | undefined, variant: SheetVariant, format: ExportFormat) {
    setRunning(`${group}-${variant}-${format}`);
    setError("");
    try {
      await downloadExam(exam, variant, format, { group, gradeScale: profile.gradeScale, style: profile.sheetStyle });
    } catch (err) {
      console.error(err);
      setError("Nie udało się utworzyć pliku. Spróbuj jeszcze raz.");
    } finally {
      setRunning(null);
    }
  }

  const button = (group: Group | undefined, variant: SheetVariant, format: ExportFormat, primary: boolean) => {
    const what = variant === "klucz" ? "Klucz odpowiedzi" : variant === "dostosowany" ? "Arkusz dostosowany" : "Arkusz dla ucznia";
    const fmt = format === "pdf" ? "PDF" : "Word";
    // Małe przyciski mówią tylko to, czego nie mówi opis rzędu: „arkusz”/„klucz” albo „PDF”/„Word”.
    const label = primary ? `${what} (${fmt})` : variant === "dostosowany" ? fmt : variant === "klucz" ? "klucz" : "arkusz";
    const full = `${what} (${fmt})`;
    return (
      <button
        className={primary ? "btn-primary" : "btn"}
        // W klasówce z grupami sam „Arkusz dla ucznia” nie mówi, o którą grupę chodzi.
        aria-label={group ? `Grupa ${group}, ${full.charAt(0).toLowerCase()}${full.slice(1)}` : label === full ? undefined : full}
        disabled={s.kept === 0 || running !== null}
        onClick={() => run(group, variant, format)}
      >
        {running === `${group}-${variant}-${format}` ? "Tworzę plik…" : label}
      </button>
    );
  };

  return (
    <div className="space-y-4" data-testid="export-panel">
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <h3 className="font-medium">Pobierz klasówkę</h3>
        <p className="text-sm text-muted">
          {s.kept === 0
            ? "Pobierzesz ją, gdy w „Twojej klasówce” będzie co najmniej jedno zadanie."
            : `W pliku: ${s.kept} ${plural(s.kept, "zadanie", "zadania", "zadań")}, razem ${plPoints(s.points)} pkt.`}
          {s.pending > 0 && ` Propozycje czekające na decyzję (${s.pending}) nie trafią do pliku.`}
        </p>
        {groups.map((group) => (
          <div key={group ?? "one"} className="space-y-2" data-testid={group ? `export-group-${group}` : undefined}>
            {group && <p className="text-sm font-medium">Grupa {group}</p>}
            <div className="flex flex-wrap gap-2">
              {button(group, "uczen", "pdf", true)}
              {button(group, "klucz", "pdf", true)}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>Wersja dostosowana:</span>
              {button(group, "dostosowany", "pdf", false)}
              {button(group, "dostosowany", "docx", false)}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>Do poprawek w Wordzie:</span>
              {button(group, "uczen", "docx", false)}
              {button(group, "klucz", "docx", false)}
            </div>
          </div>
        ))}
        <p className="text-xs text-muted" data-testid="adapted-hint">
          Wersja dostosowana ma te same zadania i ten sam klucz. Ma większe pismo, każde zadanie w ramce z jasnym poleceniem i
          więcej miejsca na pisanie, bez czasu i bez żadnego oznaczenia na kartce. Dla uczniów z dysleksją najlepiej
          wydrukować ją na kremowym papierze.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      <Fold
        title="Więcej opcji"
        hint={`grupy A i B${exam.groupB ? " (są)" : ""} · styl wydruku · skala ocen`}
        open={Boolean(exam.groupB)}
        testId="exam-options"
      >
        <GroupPanel exam={exam} up={up} />

        <div className="border-t border-border pt-3">
          <SheetStylePicker
            label="Styl wydruku arkusza"
            value={preview.style}
            onChange={(id) => up((x) => ({ ...x, sheetStyle: id }))}
            note="Styl zmienia wygląd arkusza dla ucznia: pismo, marginesy i miejsce na odpowiedź. Zadania i klucz zostają te same. Styl na start ustawiasz w profilu."
          />
        </div>

        <div className="space-y-2 border-t border-border pt-3 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={withGrades}
              onChange={(e) => up((x) => ({ ...x, gradesInKey: e.target.checked }))}
            />
            Skala ocen w kluczu odpowiedzi
          </label>
          {withGrades && preview.grades && (
            <>
              <table className="w-full max-w-md text-left" data-testid="grade-preview">
                <thead>
                  <tr className="text-muted">
                    <th className="py-0.5 font-normal">Ocena</th>
                    <th className="py-0.5 font-normal">Próg</th>
                    <th className="py-0.5 text-right font-normal">Punkty</th>
                  </tr>
                </thead>
                <tbody>
                  {gradeLines(preview).map(([label, threshold, points], i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="py-0.5">{label}</td>
                      <td className="py-0.5 text-muted">{threshold}</td>
                      <td className="py-0.5 text-right tabular-nums">{points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-muted">
                {gradeNote(preview)} Progi ustawiasz w{" "}
                <Link href="/profil" className="text-accent underline">
                  profilu
                </Link>
                .
              </p>
            </>
          )}
          {withGrades && !preview.grades && <p className="text-muted">Skala pojawi się, gdy klasówka będzie miała punkty.</p>}
        </div>
      </Fold>
    </div>
  );
}
