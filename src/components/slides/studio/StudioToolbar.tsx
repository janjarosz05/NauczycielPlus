"use client";

import type { ReactNode } from "react";
import {
  addLabel, addToList, canAdd, canRemove, extraOf, listSpot, moveInList, partName, removePart, resizePart, setLook, toggleAnswer, updateExtra,
  type Change, type SlideDoc,
} from "@/lib/presentations/parts";
import { drawnText, drawSlide } from "@/lib/presentations/shapes";
import type { Theme } from "@/lib/themes";
import type { PartColor } from "@/lib/types";

interface Props {
  doc: SlideDoc;
  theme: Theme;
  selected: string | null;
  onDoc: (doc: SlideDoc, tag?: string) => void;
  onChange: (change: Change) => void;
}

const COLOR_NAMES: Record<PartColor, string> = { ink: "Zwykły kolor tekstu", accent: "Kolor przewodni", muted: "Przygaszony" };
const FILLS = [
  { fill: "soft", label: "Jasna ramka" },
  { fill: "solid", label: "Ramka w kolorze" },
  { fill: "none", label: "Sam obrys" },
] as const;

/** Pasek nad slajdem. Pokazuje tylko to, co da się zrobić z zaznaczonym elementem. */
export function StudioToolbar({ doc, theme, selected, onDoc, onChange }: Props) {
  const part = selected;
  const text = part ? drawnText(drawSlide(doc, theme, true), part) : undefined;
  const extra = part ? extraOf(doc, part) : undefined;
  const at = part ? listSpot(part) : null;
  if (!part || (!text && !extra)) {
    return (
      <div className="studio-toolbar" data-testid="studio-toolbar">
        <p className="shrink px-1 text-sm text-muted">Kliknij tekst na slajdzie, żeby go poprawić. Tutaj pojawią się opcje.</p>
      </div>
    );
  }
  const c = theme.colors;
  const look = (patch: Parameters<typeof setLook>[2]) => onDoc(setLook(doc, part, patch));
  const smaller = text && resizePart(doc, part, -1, theme);
  const bigger = text && resizePart(doc, part, 1, theme);
  const [before, after] = [moveInList(doc, part, -1), moveInList(doc, part, 1)];
  const answer = doc.body.layout === "pytanie" && at?.list === "option" ? doc.body.answer === at.index : null;
  const inTable = part.startsWith("row:") || part.startsWith("head:");
  const alignable = text && !inTable && at?.list !== "item" && at?.list !== "option";
  const removable = canRemove(doc, part);

  return (
    <div className="studio-toolbar" role="toolbar" aria-label={`Opcje: ${partName(doc, part)}`} data-testid="studio-toolbar">
      <span className="mr-1 max-w-44 truncate px-1 text-sm font-semibold" data-testid="studio-part">
        {partName(doc, part)}
      </span>
      {text && (
        <>
          <Group>
            <Tool label="Mniejsze litery" disabled={!smaller} onClick={() => smaller && onDoc(smaller)}>
              <span className="text-xs font-bold">A−</span>
            </Tool>
            <span className="w-7 text-center text-xs tabular-nums text-muted" title="Rozmiar liter w punktach, jak w PowerPoincie" data-testid="studio-size">
              {text.size}
            </span>
            <Tool label={bigger ? "Większe litery" : "Większe litery już się nie zmieszczą"} disabled={!bigger} onClick={() => bigger && onDoc(bigger)}>
              <span className="text-base font-bold">A+</span>
            </Tool>
          </Group>
          <Group>
            <Tool label="Pogrubienie (Ctrl+B)" pressed={!!text.bold} onClick={() => look({ bold: !text.bold })}>
              <span className="font-bold">B</span>
            </Tool>
            <Tool label="Kursywa (Ctrl+I)" pressed={!!text.italic} onClick={() => look({ italic: !text.italic })}>
              <span className="font-serif italic">I</span>
            </Tool>
            {alignable && (
              <Tool
                label={text.align === "center" ? "Wyrównaj do lewej" : "Wyśrodkuj"}
                onClick={() => look({ align: text.align === "center" ? "left" : "center" })}
              >
                <Icon d={text.align === "center" ? "M5 5h10M3 10h14M6 15h8" : "M3 5h14M3 10h9M3 15h12"} />
              </Tool>
            )}
          </Group>
          {!!text.colors?.length && (
            <Group>
              {text.colors.map((color) => (
                <Tool key={color} label={COLOR_NAMES[color]} pressed={!text.mark && text.color === c[color]} onClick={() => look({ color, mark: undefined })}>
                  <span className="h-5 w-5 rounded-full border border-line-strong" style={{ background: c[color] }} />
                </Tool>
              ))}
              <Tool label="Zakreślacz" pressed={!!text.mark} onClick={() => look({ mark: !text.mark, color: undefined })}>
                <span className="rounded-sm px-1 text-sm leading-5 font-semibold" style={{ background: c.accentSoft, color: c.ink }}>
                  ab
                </span>
              </Tool>
            </Group>
          )}
        </>
      )}
      {extra?.kind === "ramka" && (
        <Group>
          {FILLS.map(({ fill, label }) => (
            <Tool key={fill} label={label} pressed={(extra.fill ?? "soft") === fill} onClick={() => onDoc(updateExtra(doc, { ...extra, fill }))}>
              <span
                className="h-4 w-6 rounded-[4px] border-2"
                style={{ borderColor: c.accent, background: fill === "none" ? c.paper : fill === "soft" ? c.accentSoft : c.accent }}
              />
            </Tool>
          ))}
        </Group>
      )}
      {answer !== null && (
        <button type="button" className="tool px-2.5 text-sm font-semibold" aria-pressed={answer} onMouseDown={hold} onClick={() => onDoc(toggleAnswer(doc, part))}>
          ✓ Poprawna
        </button>
      )}
      {at && (
        <Group>
          <Tool label="Przesuń wcześniej" disabled={!before} onClick={() => before && onChange(before)}>
            <Icon d="M10 16V4M5 9l5-5 5 5" />
          </Tool>
          <Tool label="Przesuń później" disabled={!after} onClick={() => after && onChange(after)}>
            <Icon d="M10 4v12M5 11l5 5 5-5" />
          </Tool>
          <button
            type="button"
            className="tool px-2.5 text-sm font-semibold"
            disabled={!canAdd(doc.body)}
            onMouseDown={hold}
            onClick={() => {
              const next = addToList(doc, part);
              if (next) onChange(next);
            }}
          >
            + {addLabel(doc.body)}
          </button>
        </Group>
      )}
      <Tool label={removable ? "Usuń" : "Wyczyść tekst"} disabled={!removable && !text?.text} onClick={() => onChange(removePart(doc, part))}>
        <Icon d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6M8.5 9v4.5M11.5 9v4.5" />
      </Tool>
    </div>
  );
}

/** Kliknięcie w pasek nie zabiera kursora z tekstu, więc można dalej pisać. */
const hold = (e: { preventDefault: () => void }) => e.preventDefault();

const Group = ({ children }: { children: ReactNode }) => <div className="flex items-center gap-0.5 border-l border-border pl-1.5">{children}</div>;

function Tool({ label, pressed, disabled, onClick, children }: { label: string; pressed?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="tool" title={label} aria-label={label} aria-pressed={pressed} disabled={disabled} onMouseDown={hold} onClick={onClick}>
      {children}
    </button>
  );
}

export function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
