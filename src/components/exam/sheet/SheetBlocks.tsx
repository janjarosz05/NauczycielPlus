import type { ReactNode } from "react";
import { dots, excerpt, gradeLines, gradeNote, groupSuffix, LETTERS, metaLine, type SheetModel, type SheetTask } from "@/lib/export/sheet";
import { GRID_PT, gridRowsFor, TASK_GUIDE, writingLinesFor, type SheetStyle } from "@/lib/export/sheetStyle";
import { A4, ROBOTO_LINE } from "@/lib/export/preview";
import { plPoints } from "@/lib/pl";

/*
 * Elementy kartki narysowane w HTML tak, jak układa je plik PDF (lib/export/pdf.ts): te same wielkości,
 * odstępy i linie, w punktach wydruku. `--u` to jeden punkt na ekranie (sheet.css). Zmiana układu w pdf.ts
 * wymaga tej samej zmiany tutaj.
 */

/** Wymiar w punktach wydruku. */
export const pt = (n: number) => `calc(var(--u) * ${n})`;

const GREY = "#666";

/** Wiersz nagłówka klucza powtarza się na każdej stronie, tak jak w pliku. */
export const KEY_HEAD_HEIGHT = 11 * 1.2 * ROBOTO_LINE + 6;

export function SheetHeader({ m, st }: { m: SheetModel; st: SheetStyle }) {
  const scale = st.fontSize / 11;
  const head = Math.max(10, st.fontSize - 3);
  const small = Math.max(10, st.fontSize - 2);
  return (
    <>
      <div className="flex" style={{ fontSize: pt(head), marginBottom: pt(22), columnGap: pt(10) }}>
        <p className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">Imię i nazwisko: {dots(47, head)}</p>
        <p>Klasa: {dots(14, head)}</p>
        <p>Data: {dots(18, head)}</p>
      </div>
      <div className="flex items-start" style={{ gap: pt(16) }}>
        <div className="min-w-0 flex-1" style={{ marginBottom: pt(16) }}>
          <div className="flex items-start font-bold" style={{ gap: pt(12), marginBottom: pt(4) }}>
            <p className="min-w-0 flex-1 break-words" style={{ fontSize: pt(Math.round(18 * scale)) }}>
              {m.title}
            </p>
            {m.group && <p style={{ fontSize: pt(Math.round(14 * scale)), paddingTop: pt(4) }}>Grupa {m.group}</p>}
          </div>
          <p style={{ fontSize: pt(st.fontSize - 1), color: GREY }}>{metaLine(m, { time: !st.adapted })}</p>
        </div>
        <table className="sheet-score" style={{ fontSize: pt(small) }}>
          <tbody>
            {[
              ["Punkty", `/ ${plPoints(m.totalPoints)}`],
              ["Ocena", ""],
            ].map(([label, right]) => (
              <tr key={label}>
                <td style={{ padding: `${pt(5)} ${pt(6)}` }}>{label}</td>
                <td style={{ padding: `${pt(5)} ${pt(6)}`, minWidth: pt(small * 5.5), color: GREY, textAlign: "right" }}>{right}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {m.instructions && (
        <p className="whitespace-pre-wrap" style={{ fontStyle: st.adapted ? undefined : "italic", marginBottom: pt(st.adapted ? 16 : 14) }}>
          {m.instructions}
        </p>
      )}
    </>
  );
}

function Writing({ t, st }: { t: SheetTask; st: SheetStyle }) {
  const lines = writingLinesFor(t.type, st, t.points);
  if (!lines) return null;
  if (st.answer === "grid") {
    // Pełne kratki, wyrównane do lewej.
    const width = A4.width - 2 * st.margin - (st.frame ? 18 : 0);
    const cell = pt(GRID_PT);
    return (
      <div className="flow-root" style={{ paddingTop: pt(5), paddingBottom: pt(4) }}>
        <div
          className="sheet-grid"
          style={{
            width: pt(Math.floor(width / GRID_PT) * GRID_PT),
            height: pt(gridRowsFor(t.type, st, t.points) * GRID_PT),
            backgroundSize: `${cell} ${cell}`,
          }}
        />
      </div>
    );
  }
  return (
    <div style={{ marginBottom: pt(4) }}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="sheet-line" style={{ height: pt(st.lineGap) }} />
      ))}
    </div>
  );
}

export function SheetTaskView({ t, st }: { t: SheetTask; st: SheetStyle }) {
  const small = pt(st.fontSize - 1);
  const gap = pt(st.adapted ? 4 : 1);
  return (
    <div className={st.frame ? "sheet-frame" : undefined} style={st.frame ? { padding: pt(8) } : undefined}>
      <p className="flex justify-between">
        <strong>Zadanie {t.no}.</strong>
        <span style={{ color: GREY, fontSize: st.frame ? undefined : small }}>.......... / {plPoints(t.points)} pkt</span>
      </p>
      <p className="break-words whitespace-pre-wrap" style={{ margin: `${pt(3)} 0 ${pt(st.adapted ? 4 : 5)}` }}>
        {t.content}
      </p>
      {st.adapted && (
        <p className="font-bold" style={{ marginBottom: pt(6) }}>
          {TASK_GUIDE[t.type]}
        </p>
      )}
      {!!t.options?.length && (
        <ul style={{ marginLeft: pt(14), marginBottom: pt(2) }}>
          {t.options.map((o, i) => (
            <li key={i} style={{ paddingBlock: gap }}>
              <span className={st.adapted ? "font-bold" : undefined}>{LETTERS[i]}. </span>
              {o}
            </li>
          ))}
        </ul>
      )}
      {t.type === "prawda-falsz" && (
        <p className="whitespace-pre-wrap" style={{ margin: `${pt(st.adapted ? 2 : 0)} 0 ${pt(2)} ${pt(14)}` }}>
          {st.adapted ? (
            <>
              <strong>P</strong>
              {" (prawda)          "}
              <strong>F</strong> (fałsz)
            </>
          ) : (
            "Zakreśl:   P (prawda)   /   F (fałsz)"
          )}
        </p>
      )}
      {t.type === "obliczeniowe" && !st.adapted && <p style={{ color: GREY, fontSize: small }}>Obliczenia:</p>}
      <Writing t={t} st={st} />
      {t.type === "obliczeniowe" && (
        <p className="overflow-hidden whitespace-nowrap" style={{ marginTop: pt(6) }}>
          Odpowiedź: {dots(70, st.fontSize)}
        </p>
      )}
    </div>
  );
}

export const KeyHead = () => (
  <div className="sheet-key sheet-key-head">
    <span>Nr</span>
    <span>Zadanie i oczekiwana odpowiedź</span>
    <span className="text-right">Pkt</span>
  </div>
);

/** Klucz odpowiedzi jako lista bloków: nagłówek, wiersz na zadanie, suma i skala ocen. */
export function keyBlocks(m: SheetModel): ReactNode[] {
  const grades = gradeLines(m);
  return [
    <div key="head">
      <p className="font-bold" style={{ fontSize: pt(18), marginBottom: pt(4) }}>
        Klucz odpowiedzi{groupSuffix(m)}
      </p>
      <p style={{ fontSize: pt(10), color: GREY, marginBottom: pt(16) }}>{[m.title, m.subtitle].filter(Boolean).join(" · ")}</p>
      <KeyHead />
    </div>,
    ...m.key.map((r) => (
      <div key={r.no} className="sheet-key">
        <span>{r.no}.</span>
        <span className="min-w-0">
          <span className="block" style={{ fontSize: pt(9), color: GREY, marginBottom: pt(2) }}>
            {excerpt(r.content)}
          </span>
          <span className="block break-words whitespace-pre-wrap">{r.answer || "(brak klucza)"}</span>
        </span>
        <span className="text-right">{plPoints(r.points)}</span>
      </div>
    )),
    <div key="sum" className="sheet-key sheet-key-sum font-bold">
      <span />
      <span className="text-right">Razem</span>
      <span className="text-right">{plPoints(m.totalPoints)}</span>
    </div>,
    ...(m.grades
      ? [
          <div key="grades" style={{ paddingTop: pt(22) }}>
            <p className="font-bold" style={{ fontSize: pt(13), marginBottom: pt(6) }}>
              Skala ocen
            </p>
            <div className="sheet-key sheet-key-head sheet-grade">
              <span>Ocena</span>
              <span>Próg</span>
              <span className="text-right">Punkty</span>
            </div>
            {grades.map(([label, threshold, points], i) => (
              <div key={i} className={`sheet-key sheet-grade ${i === grades.length - 1 ? "sheet-key-sum" : ""}`}>
                <span>{label}</span>
                <span style={{ color: GREY }}>{threshold}</span>
                <span className="text-right">{points}</span>
              </div>
            ))}
            <p style={{ fontSize: pt(9), color: GREY, marginTop: pt(6) }}>{gradeNote(m)}</p>
          </div>,
        ]
      : []),
  ];
}
