"use client";

import Link from "next/link";
import { Fold } from "@/components/Fold";
import { SheetStylePicker } from "@/components/looks/SheetStylePicker";
import * as ops from "@/lib/exams/ops";
import type { ExportFormat } from "@/lib/export/download";
import { gradeLines, gradeNote, type Group, type SheetModel, type SheetVariant } from "@/lib/export/sheet";
import { sheetStyleOf } from "@/lib/export/sheetStyle";
import { plPoints, plural } from "@/lib/pl";
import type { Exam, TeacherProfile } from "@/lib/types";
import { GroupPanel } from "./GroupPanel";
import { fileId, useExamDownload } from "./useExamDownload";
import type { Up } from "./useGenerator";

const WHAT: Record<SheetVariant, string> = { uczen: "Arkusz dla ucznia", klucz: "Klucz odpowiedzi", dostosowany: "Arkusz dostosowany" };

interface Props {
  exam: Exam;
  profile: TeacherProfile;
  up: Up;
  /** Arkusz klasówki (grupa A): styl i skala ocen. */
  model: SheetModel;
  /** Kartka obok pokazuje to, co właśnie trafiło do pliku. */
  onView: (variant: SheetVariant, group: Group | undefined) => void;
  onTasksStep: () => void;
}

/** Krok 3: pliki do pobrania, a niżej to, co zmienia wygląd wydruku. Każdą zmianę od razu widać na kartce obok. */
export function PrintStep({ exam, profile, up, model, onView, onTasksStep }: Props) {
  const files = useExamDownload(exam, profile);
  const s = ops.summary(exam);
  const withGrades = exam.gradesInKey !== false;
  const groups: (Group | undefined)[] = exam.groupB ? ["A", "B"] : [undefined];

  const button = (group: Group | undefined, variant: SheetVariant, format: ExportFormat, look: string, short?: string) => {
    const what = `${WHAT[variant]} (${format === "pdf" ? "PDF" : "Word"})`;
    const full = group ? `Grupa ${group}, ${what.charAt(0).toLowerCase()}${what.slice(1)}` : what;
    return (
      <button
        type="button"
        className={look}
        // Krótki napis („Klucz”) potrzebuje pełnej nazwy dla czytnika ekranu.
        aria-label={short ? full : undefined}
        disabled={s.kept === 0 || files.running !== null}
        onClick={() => {
          onView(variant, group);
          void files.run(group, variant, format);
        }}
      >
        {files.running === fileId(group, variant, format) ? "Tworzę plik…" : (short ?? full)}
      </button>
    );
  };

  return (
    <div className="space-y-6" data-testid="export-panel">
      <section className="space-y-4" aria-labelledby="print-heading">
        <h2 id="print-heading" className="sr-only">
          Pobierz klasówkę
        </h2>
        {s.kept === 0 ? (
          <div className="space-y-3">
            <p className="text-[1.1rem]">Na kartce nie ma jeszcze zadań, więc nie ma czego drukować.</p>
            <button type="button" className="btn-go w-full" onClick={onTasksStep}>
              Wróć do zadań
            </button>
          </div>
        ) : (
          <p className="text-[1.1rem]">
            W pliku: {s.kept} {plural(s.kept, "zadanie", "zadania", "zadań")}, razem {plPoints(s.points)} pkt.
          </p>
        )}
        {s.pending > 0 && <p className="font-semibold text-warn">Propozycje czekające na decyzję ({s.pending}) nie trafią do pliku.</p>}
        {groups.map((group) => (
          <div key={group ?? "one"} className="space-y-2" data-testid={group ? `export-group-${group}` : undefined}>
            {group && <h3>Grupa {group}</h3>}
            <div className="grid gap-2">
              {button(group, "uczen", "pdf", group || s.kept === 0 ? "btn-primary" : "btn-go")}
              {button(group, "klucz", "pdf", group || s.kept === 0 ? "btn" : "btn-primary")}
              {button(group, "dostosowany", "pdf", "btn")}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-muted">Word:</span>
              {button(group, "uczen", "docx", "btn", "Arkusz")}
              {button(group, "klucz", "docx", "btn", "Klucz")}
              {button(group, "dostosowany", "docx", "btn", "Dostosowany")}
            </div>
          </div>
        ))}
        {files.error && (
          <p className="font-semibold text-danger" role="alert">
            {files.error}
          </p>
        )}
        <details>
          <summary className="cursor-pointer font-semibold text-muted">Czym jest arkusz dostosowany?</summary>
          <p className="mt-1" data-testid="adapted-hint">
            To te same zadania i ten sam klucz. Pismo jest większe, każde zadanie w ramce z jasnym poleceniem i z większym miejscem na
            pisanie. Bez czasu i bez żadnego oznaczenia na kartce. Dla uczniów z dysleksją najlepiej wydrukować go na kremowym papierze.
          </p>
        </details>
      </section>

      <div>
        <Fold title="Styl wydruku" hint={sheetStyleOf(model.style).name} testId="exam-style">
          <SheetStylePicker
            label="Styl wydruku arkusza"
            value={model.style}
            onChange={(id) => up((x) => ({ ...x, sheetStyle: id }))}
            note="Zadania i klucz zostają te same. Styl na start ustawiasz w profilu."
          />
        </Fold>

        <Fold title="Grupy A i B" hint={exam.groupB ? "są dwie grupy" : "jedna wersja dla całej klasy"} open={Boolean(exam.groupB)} testId="exam-groups">
          <GroupPanel exam={exam} up={up} />
        </Fold>

        <Fold title="Skala ocen w kluczu" hint={withGrades ? "drukuje się pod kluczem" : "wyłączona"} testId="exam-grades">
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              className="h-5 w-5 accent-[var(--act)]"
              checked={withGrades}
              onChange={(e) => up((x) => ({ ...x, gradesInKey: e.target.checked }))}
            />
            Skala ocen w kluczu odpowiedzi
          </label>
          {withGrades && model.grades && (
            <>
              <table className="w-full text-left" data-testid="grade-preview">
                <thead>
                  <tr className="text-muted">
                    <th className="py-1 font-normal">Ocena</th>
                    <th className="py-1 font-normal">Próg</th>
                    <th className="py-1 text-right font-normal">Punkty</th>
                  </tr>
                </thead>
                <tbody>
                  {gradeLines(model).map(([label, threshold, points], i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="py-1">{label}</td>
                      <td className="py-1 text-muted">{threshold}</td>
                      <td className="py-1 text-right tabular-nums">{points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-sm text-muted">
                {gradeNote(model)} Progi ustawiasz w{" "}
                <Link href="/profil" className="text-accent underline">
                  profilu
                </Link>
                .
              </p>
            </>
          )}
          {withGrades && !model.grades && <p className="text-muted">Skala pojawi się, gdy klasówka będzie miała punkty.</p>}
        </Fold>
      </div>
    </div>
  );
}
