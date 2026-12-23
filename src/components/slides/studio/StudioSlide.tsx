"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  addToList, dragExtra, extraOf, listSpot, partHint, partName, partsOf, pasteLines, readPart, removePart, snap, straighten, updateExtra, writePart,
  canRemove, type Change, type Grip, type Guides, type SlideDoc,
} from "@/lib/presentations/parts";
import { bodyArea, drawSlide, SLIDE_H, SLIDE_W, type ShapeText, type SlideShape } from "@/lib/presentations/shapes";
import type { Theme } from "@/lib/themes";
import type { SlideExtra } from "@/lib/types";
import { inch } from "../SlideShapes";
import { SlideSurface } from "../SlideSurface";
import { caretOf, PartText } from "./PartText";

interface Props {
  doc: SlideDoc;
  theme: Theme;
  selected: string | null;
  onSelect: (part: string | null) => void;
  /** Zmiana treści. `tag` łączy pisanie w jeden krok „Cofnij”. */
  onDoc: (doc: SlideDoc, tag?: string) => void;
  /** Zmiana, po której kursor ma stanąć w innym elemencie. */
  onChange: (change: Change) => void;
  /** Stawia kursor w elemencie. */
  onFocusPart: (part: string) => void;
  /** Krótka wiadomość, gdy czegoś nie da się zrobić. */
  onNotice: (text: string) => void;
}

const FULL = "W tym układzie nie zmieści się już więcej.";
const unquoted = (s: string) => s.replace(/^[„"“«]+|[”"“»]+$/g, "");

/** Duży slajd, na którym się pracuje: kliknięcie zaznacza i stawia kursor, własne elementy można przeciągać. */
export function StudioSlide({ doc, theme, selected, onSelect, onDoc, onChange, onFocusPart, onNotice }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ part: string; grip: Grip; x: number; y: number; extra: SlideExtra; height: number; moved: boolean } | null>(null);
  /** Element w trakcie przeciągania. Do treści slajdu trafia dopiero po puszczeniu, jako jeden krok „Cofnij”. */
  const [live, setLive] = useState<{ extra: SlideExtra; guides: Guides } | null>(null);

  const shown = live ? updateExtra(doc, live.extra) : doc;
  const drawing = drawSlide(shown, theme, true);
  const shapeOf = (part: string) => drawing.extras.find((s): s is Exclude<SlideShape, { type: "table" }> => s.type !== "table" && s.part === part);
  const heightOf = (part: string) => {
    const s = shapeOf(part);
    return s?.type === "box" ? s.h : 0;
  };

  function text(t: ShapeText) {
    const part = t.part;
    if (!part) return t.text;
    const raw = readPart(doc, part);
    return (
      <PartText
        part={part}
        value={part === "quote" ? unquoted(raw) : raw}
        label={partName(doc, part)}
        hint={partHint(doc, part)}
        mark={t.mark}
        quote={part === "quote"}
        onText={(value) => onDoc(writePart(doc, part, value), `text:${part}`)}
        onLines={(lines) => {
          const el = document.activeElement as HTMLElement;
          const [from, to] = caretOf(el);
          const now = el.textContent ?? "";
          const at = listSpot(part);
          const splits = at?.list === "item" || at?.list === "option";
          if (!splits) return onDoc(writePart(doc, part, `${now.slice(0, from)}${lines.join(" ")}${now.slice(to)}`));
          onChange(pasteLines(doc, part, [`${now.slice(0, from)}${lines[0]}`, ...lines.slice(1, -1), `${lines.at(-1)}${now.slice(to)}`]));
        }}
      />
    );
  }

  // ---------- Mysz i palec ----------

  function pointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const part = target.closest<HTMLElement>("[data-part]")?.dataset.part ?? null;
    const grip = target.closest<HTMLElement>("[data-grip]")?.dataset.grip as Grip | undefined;
    const typing = !!target.closest("[data-edit]");
    if (!part) return onSelect(null);
    const extra = extraOf(doc, part);
    // W tekście, w którym stoi kursor, mysz działa jak zwykle (zaznacza litery).
    const inside = typing && document.activeElement === target.closest("[data-edit]");
    if (extra && !inside) {
      e.preventDefault();
      onSelect(part);
      // Fokus bez kursora: strzałki na klawiaturze dosuwają element, a Delete go usuwa.
      root.current?.querySelector<HTMLElement>(`[data-part="${CSS.escape(part)}"][tabindex]`)?.focus({ preventScroll: true });
      drag.current = { part, grip: grip ?? "move", x: e.clientX, y: e.clientY, extra, height: heightOf(part), moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (!typing) {
      e.preventDefault();
      onFocusPart(part);
    }
  }

  function pointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || !root.current) return;
    const [px, py] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moved && Math.hypot(px, py) < 4) return;
    d.moved = true;
    const scale = SLIDE_W / root.current.getBoundingClientRect().width;
    const moved = straighten(dragExtra(d.extra, d.grip, px * scale, py * scale), d.grip);
    setLive(d.grip === "move" ? snap(moved, d.height, bodyArea(theme)) : { extra: moved, guides: {} });
  }

  function pointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved && live) onDoc(updateExtra(doc, live.extra));
    else if (d.grip === "move" && d.extra.kind !== "strzalka") onFocusPart(d.part);
    setLive(null);
  }

  // ---------- Klawiatura ----------

  /** Enter w tekście: następne puste miejsce albo nowy element listy. */
  function enter(part: string, el: HTMLElement) {
    const at = listSpot(part);
    if (at?.list === "item" || at?.list === "option") {
      const [from, to] = caretOf(el);
      const now = el.textContent ?? "";
      if (!now.trim()) return;
      const next = addToList(doc, part);
      if (!next?.select) return onNotice(FULL);
      const split = writePart(next.doc, part, now.slice(0, from).trimEnd());
      return onChange({ doc: writePart(split, next.select, now.slice(to).trimStart()), select: next.select });
    }
    const order = partsOf(doc).filter((p) => !p.startsWith("extra:"));
    const next = order[order.indexOf(part) + 1];
    if (next && order.includes(part)) return onFocusPart(next);
    if (!at) return el.closest<HTMLElement>("[data-part]")?.focus();
    const added = addToList(doc, part);
    if (added) onChange(added);
    else onNotice(FULL);
  }

  function keyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.nativeEvent.isComposing) return;
    const target = e.target as HTMLElement;
    const part = target.closest<HTMLElement>("[data-part]")?.dataset.part;
    if (!part) return;
    const typing = target.closest<HTMLElement>("[data-edit]");
    if (typing) {
      if (e.key === "Enter") {
        e.preventDefault();
        enter(part, typing);
      } else if (e.key === "Escape") {
        e.preventDefault();
        typing.closest<HTMLElement>("[data-part]")?.focus();
      } else if (e.key === "Backspace" && !typing.textContent && canRemove(doc, part)) {
        e.preventDefault();
        const order = partsOf(doc);
        onChange({ ...removePart(doc, part), select: order[Math.max(0, order.indexOf(part) - 1)] });
      }
      return;
    }
    const extra = extraOf(doc, part);
    const move = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (e.key === "Escape") {
      e.preventDefault();
      // Fokus zostaje na slajdzie, więc Tab idzie dalej od początku jego elementów.
      root.current?.focus({ preventScroll: true });
      onSelect(null);
    } else if (e.key === "Enter" && extra?.kind !== "strzalka") {
      e.preventDefault();
      onFocusPart(part);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onChange(removePart(doc, part));
    } else if (extra && move) {
      e.preventDefault();
      const grip = !e.shiftKey ? "move" : extra.kind === "strzalka" ? "end" : "size";
      onDoc(updateExtra(doc, dragExtra(extra, grip, move[0], move[1])), `move:${part}`);
    }
  }

  const chosen = selected ? shapeOf(selected) : undefined;
  const correct = doc.body.layout === "pytanie" ? drawing.shapes.find((s) => s.type === "box" && s.part === `option:${(doc.body as { answer: number }).answer}`) : undefined;
  return (
    <div
      ref={root}
      tabIndex={-1}
      className="studio-slide @container relative w-full select-none"
      data-testid="studio-slide"
      data-layout={doc.body.layout}
      data-theme={theme.id}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={() => {
        drag.current = null;
        setLive(null);
      }}
      onKeyDown={keyDown}
      onFocus={(e) => {
        const part = (e.target as HTMLElement).closest<HTMLElement>("[data-part]")?.dataset.part;
        if (part && part !== selected) onSelect(part);
      }}
    >
      <SlideSurface drawing={drawing} theme={theme} text={text} selected={selected} editable />
      {correct?.type === "box" && (
        <span className="studio-answer" style={{ left: `calc(${inch(correct.x + correct.w)} - 0.5rem)`, top: inch(correct.y) }}>
          ✓ poprawna, widzisz to tylko Ty
        </span>
      )}
      {/* Strzałka jest cienka, więc klika się w niewidoczny pasek wokół niej. */}
      {drawing.extras.map((s) => s.type === "line" && s.part && <ArrowHit key={s.part} s={s} part={s.part} selected={s.part === selected} />)}
      {chosen?.type === "line" && (
        <>
          <Dot x={chosen.x1} y={chosen.y1} part={selected!} grip="start" />
          <Dot x={chosen.x2} y={chosen.y2} part={selected!} grip="end" />
        </>
      )}
      {chosen?.type === "box" && (
        <>
          <Dot x={chosen.x + chosen.w} y={chosen.y + chosen.h / 2} part={selected!} grip="width" cursor="ew-resize" />
          {chosen.stroke || chosen.fill ? <Dot x={chosen.x + chosen.w} y={chosen.y + chosen.h} part={selected!} grip="size" cursor="nwse-resize" /> : null}
          <MoveGrip x={chosen.x + chosen.w / 2} y={chosen.y + chosen.h > SLIDE_H - 0.6 ? chosen.y - 0.35 : chosen.y + chosen.h + 0.35} part={selected!} />
        </>
      )}
      {live?.guides.x !== undefined && <div className="studio-guide" style={{ left: inch(live.guides.x), top: 0, width: 1, height: inch(SLIDE_H) }} />}
      {live?.guides.y !== undefined && <div className="studio-guide" style={{ top: inch(live.guides.y), left: 0, height: 1, width: inch(SLIDE_W) }} />}
    </div>
  );
}

function ArrowHit({ s, part, selected }: { s: Extract<SlideShape, { type: "line" }>; part: string; selected: boolean }) {
  const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
  return (
    <div
      className="studio-arrow"
      data-part={part}
      data-selected={selected || undefined}
      role="button"
      tabIndex={0}
      aria-label="Strzałka. Strzałki na klawiaturze przesuwają, z klawiszem Shift zmieniają koniec."
      style={{
        left: inch(s.x1),
        top: inch(s.y1),
        width: inch(Math.hypot(s.x2 - s.x1, s.y2 - s.y1)),
        height: inch(0.44),
        transform: `rotate(${angle.toFixed(4)}rad) translateY(-50%)`,
      }}
    />
  );
}

const Dot = ({ x, y, part, grip, cursor = "move" }: { x: number; y: number; part: string; grip: Grip; cursor?: string }) => (
  <div className="studio-dot" data-part={part} data-grip={grip} style={{ left: inch(x), top: inch(y), cursor }} />
);

/** Uchwyt do przesuwania, widoczny też wtedy, gdy w elemencie stoi kursor. */
const MoveGrip = ({ x, y, part }: { x: number; y: number; part: string }) => (
  <div className="studio-move" data-part={part} data-grip="move" data-tip="Przeciągnij, żeby przesunąć" style={{ left: inch(x), top: inch(y) }}>
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10 2v16M2 10h16M7.5 4.5 10 2l2.5 2.5M7.5 15.5 10 18l2.5-2.5M4.5 7.5 2 10l2.5 2.5M15.5 7.5 18 10l-2.5 2.5" />
    </svg>
  </div>
);

