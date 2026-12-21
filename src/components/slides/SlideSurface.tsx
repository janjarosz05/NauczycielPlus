"use client";

import type { ReactNode } from "react";
import { POINT_GAP, POINT_INDENT, type Area, type SlideDrawing } from "@/lib/presentations/shapes";
import { CSS_FONT, type Theme } from "@/lib/themes";
import { inch, letters, plainText, pt, SlideShapes, textField, type TextRenderer } from "./SlideShapes";

const place = (a: Area) => ({ left: inch(a.x), top: inch(a.y), width: inch(a.w), height: inch(a.h) });

interface Props {
  drawing: SlideDrawing;
  theme: Theme;
  text?: TextRenderer;
  selected?: string | null;
  /** W edytorze elementy mogą dostać fokus także bez kursora w tekście (po Esc), żeby je przesuwać i usuwać. */
  editable?: boolean;
}

/** Kartka slajdu 16:9: tło i ozdoba motywu, tytuł, treść i elementy nauczyciela. Tę samą rysuje podgląd i edytor. */
export function SlideSurface({ drawing, theme, text = plainText, selected = null, editable = false }: Props): ReactNode {
  const c = theme.colors;
  const { title, points, shapes, extras } = drawing;
  const mark = (part?: string) => ({ "data-part": part, "data-selected": (!!selected && part === selected) || undefined, tabIndex: editable ? -1 : undefined });
  return (
    <div
      className="relative aspect-video w-full overflow-hidden rounded-md border border-border shadow-sm"
      style={{ background: c.paper, color: c.ink, fontFamily: CSS_FONT[theme.font] }}
    >
      {theme.deco === "stripe" && <div className="absolute inset-x-0 top-0 h-[1.6%]" style={{ background: c.accent }} />}
      {theme.deco === "band" && <div className="absolute inset-x-0 top-0 h-[20%]" style={{ background: c.accent }} />}
      {theme.deco === "side" && (
        <>
          <div className="absolute inset-y-0 left-0 w-[2.25%]" style={{ background: c.accent }} />
          {/* Ten sam pasek co we wzorcu slajdu w pliku PPTX. */}
          <div className="absolute" style={{ ...place({ x: title.x, y: 1.5, w: 1.3, h: 0.07 }), background: c.highlight }} />
        </>
      )}
      <div className="absolute" {...mark("title")} style={{ ...place(title), ...textField(title.text) }}>
        {text(title.text)}
      </div>
      {points && (
        <ul className="absolute list-disc" style={{ ...place(points), paddingLeft: pt(POINT_INDENT) }}>
          {points.rows.map((row, i) => (
            <li key={i} {...mark(row.part)} style={{ ...letters(row), marginBottom: pt(POINT_GAP) }}>
              {text(row)}
            </li>
          ))}
        </ul>
      )}
      <SlideShapes shapes={shapes} text={text} selected={selected} editable={editable} />
      <SlideShapes shapes={extras} text={text} selected={selected} editable={editable} />
    </div>
  );
}
