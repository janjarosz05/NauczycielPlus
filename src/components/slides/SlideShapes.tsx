"use client";

import type { CSSProperties, ReactNode } from "react";
import { LINE, SLIDE_W, type ShapeText, type SlideShape } from "@/lib/presentations/shapes";

/** Cale na slajdzie i punkty pisma w jednostkach cqw (procent szerokości podglądu). */
export const inch = (v: number) => `${((v / SLIDE_W) * 100).toFixed(3)}cqw`;
export const pt = (v: number) => inch(v / 72);

/** Jak narysować sam tekst. Podgląd wstawia litery, a edytor pole, w którym się pisze. */
export type TextRenderer = (t: ShapeText) => ReactNode;

/** Zakreślacz leży pod literami, a nie pod całym polem, tak jak w PowerPoincie. */
export const plainText: TextRenderer = (t) =>
  t.mark ? <span style={{ background: t.mark, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{t.text}</span> : t.text;

const ROW = { top: "flex-start", middle: "center", bottom: "flex-end" } as const;

/** Wygląd samych liter. */
export const letters = (t: ShapeText): CSSProperties => ({
  textAlign: t.align ?? "left",
  fontSize: pt(t.size),
  lineHeight: LINE,
  fontWeight: t.bold ? 700 : 400,
  fontStyle: t.italic ? "italic" : undefined,
  color: t.color,
  overflowWrap: "anywhere",
});

/** Pole tekstowe: litery i ich miejsce w pionie. */
export const textField = (t: ShapeText): CSSProperties => ({
  ...letters(t),
  display: "flex",
  flexDirection: "column",
  justifyContent: ROW[t.valign ?? "top"],
  padding: t.pad ? inch(t.pad) : undefined,
});

interface Props {
  shapes: SlideShape[];
  text?: TextRenderer;
  /** Element zaznaczony w edytorze. */
  selected?: string | null;
  editable?: boolean;
}

/** Kształty slajdu, w tych samych miejscach i rozmiarach co w pliku PowerPoint. */
export function SlideShapes({ shapes, text = plainText, selected, editable }: Props) {
  // Odpowiedź to ramka i tekst w środku. Zaznaczenie dostaje tylko pierwszy z nich, czyli ramka.
  const partOf = (s: SlideShape) => (s.type === "table" ? undefined : (s.part ?? (s.type === "box" ? s.text?.part : undefined)));
  const first = (part?: string) => shapes.findIndex((s) => !!part && partOf(s) === part);
  const chosen = first(selected ?? undefined);
  const focusable = (part?: string) => (editable && part ? -1 : undefined);
  return shapes.map((s, i) => {
    if (s.type === "line") return <Line key={i} s={s} />;
    if (s.type === "table") {
      const border = `${pt(1)} solid ${s.border}`;
      return (
        <table
          key={i}
          className="absolute table-fixed border-collapse"
          style={{ left: inch(s.x), top: inch(s.y), width: inch(s.w) }}
        >
          <tbody>
            {s.rows.map((r, j) => (
              <tr key={j} style={{ height: inch(r.h), background: r.fill }}>
                {r.cells.map((t, k) => {
                  const Cell = j === 0 ? "th" : "td";
                  return (
                    <Cell
                      key={k}
                      style={{ ...textField(t), display: "table-cell", verticalAlign: "middle", border }}
                      data-part={t.part}
                      tabIndex={focusable(t.part)}
                      data-selected={(!!selected && t.part === selected) || undefined}
                    >
                      {text(t)}
                    </Cell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    return (
      <div
        key={i}
        className="absolute"
        data-part={partOf(s)}
        data-inner={(!!partOf(s) && first(partOf(s)) !== i) || undefined}
        tabIndex={focusable(partOf(s))}
        data-selected={i === chosen || undefined}
        style={{
          left: inch(s.x),
          top: inch(s.y),
          width: inch(s.w),
          height: inch(s.h),
          background: s.fill,
          // Ramka w PowerPoincie leży na krawędzi kształtu (pół na zewnątrz), więc tu nie zabiera miejsca na tekst.
          outline: s.stroke ? `${pt(s.lw ?? 1)} solid ${s.stroke}` : undefined,
          outlineOffset: s.stroke ? pt(-(s.lw ?? 1) / 2) : undefined,
          borderRadius: s.ellipse ? "50%" : s.radius ? inch(s.radius) : undefined,
          ...(s.text ? textField(s.text) : {}),
        }}
      >
        {s.text && text(s.text)}
      </div>
    );
  });
}

/** Każda linia to poziomy pasek obrócony wokół swojego początku, więc strzałka może iść w dowolną stronę. */
function Line({ s }: { s: Extract<SlideShape, { type: "line" }> }) {
  // Grot PowerPointa ma trzy szerokości linii. Linia kończy się w jego połowie, żeby nie wystawała przed czubek.
  const head = s.arrow ? s.lw * 3 : 0;
  const angle = (Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180) / Math.PI;
  return (
    <div
      className="absolute"
      data-part={s.part}
      style={{
        left: inch(s.x1),
        top: inch(s.y1),
        width: inch(Math.hypot(s.x2 - s.x1, s.y2 - s.y1)),
        transform: `rotate(${angle.toFixed(2)}deg)`,
        transformOrigin: "0 0",
      }}
    >
      <div className="absolute left-0" style={{ background: s.color, top: pt(-s.lw / 2), right: pt(head / 2), height: pt(s.lw) }} />
      {s.arrow && (
        <div
          className="absolute right-0"
          style={{ background: s.color, top: pt(-head / 2), width: pt(head), height: pt(head), clipPath: "polygon(0 0, 100% 50%, 0 100%)" }}
        />
      )}
    </div>
  );
}
