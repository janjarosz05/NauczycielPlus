"use client";

import type { CSSProperties } from "react";
import { LINE, SLIDE_W, type ShapeText, type SlideShape } from "@/lib/presentations/shapes";

/** Cale na slajdzie i punkty pisma w jednostkach cqw (procent szerokości podglądu). */
export const inch = (v: number) => `${((v / SLIDE_W) * 100).toFixed(3)}cqw`;
export const pt = (v: number) => inch(v / 72);

const ROW = { top: "flex-start", middle: "center", bottom: "flex-end" } as const;

function textStyle(t: ShapeText): CSSProperties {
  return {
    display: "flex",
    flexDirection: "column",
    justifyContent: ROW[t.valign ?? "top"],
    textAlign: t.align ?? "left",
    fontSize: pt(t.size),
    lineHeight: LINE,
    fontWeight: t.bold ? 700 : 400,
    fontStyle: t.italic ? "italic" : undefined,
    color: t.color,
    padding: t.pad ? inch(t.pad) : undefined,
    overflowWrap: "anywhere",
  };
}

/** Kształty slajdu z układem, w tych samych miejscach i rozmiarach co w pliku PowerPoint. */
export function SlideShapes({ shapes }: { shapes: SlideShape[] }) {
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
                    <Cell key={k} style={{ ...textStyle(t), display: "table-cell", verticalAlign: "middle", border }}>
                      {t.text}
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
          ...(s.text ? textStyle(s.text) : {}),
        }}
      >
        {s.text?.text}
      </div>
    );
  });
}

function Line({ s }: { s: Extract<SlideShape, { type: "line" }> }) {
  const flat = s.y1 === s.y2;
  const half = s.lw / 2;
  // Grot PowerPointa ma trzy szerokości linii. Linia kończy się w jego połowie, żeby nie wystawała przed czubek.
  const head = s.arrow ? s.lw * 3 : 0;
  const length = Math.abs(flat ? s.x2 - s.x1 : s.y2 - s.y1);
  const body = `calc(${inch(length)} - ${pt(head / 2)})`;
  const left = inch(Math.min(s.x1, s.x2));
  const top = inch(Math.min(s.y1, s.y2));
  return (
    <>
      <div
        className="absolute"
        style={{
          background: s.color,
          left: flat ? left : `calc(${left} - ${pt(half)})`,
          top: flat ? `calc(${top} - ${pt(half)})` : top,
          width: flat ? body : pt(s.lw),
          height: flat ? pt(s.lw) : body,
        }}
      />
      {s.arrow && (
        <div
          className="absolute"
          style={{
            background: s.color,
            width: pt(head),
            height: pt(head),
            left: `calc(${inch(s.x2)} - ${pt(flat ? head : head / 2)})`,
            top: `calc(${inch(s.y2)} - ${pt(flat ? head / 2 : head)})`,
            clipPath: flat ? "polygon(0 0, 100% 50%, 0 100%)" : "polygon(0 0, 100% 0, 50% 100%)",
          }}
        />
      )}
    </>
  );
}
