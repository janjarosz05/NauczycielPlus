"use client";

import { Roboto } from "next/font/google";
import { useEffect, useMemo, type ReactNode } from "react";
import { focusMovePair } from "@/components/bench/focus";
import { filledOptions } from "@/lib/exams/draft";
import { contentHeight, ROBOTO_LINE } from "@/lib/export/preview";
import { groupSuffix, type SheetModel, type SheetTask, type SheetVariant } from "@/lib/export/sheet";
import { ADAPTED_STYLE, DEFAULT_SHEET_STYLE, sheetStyleOf, type SheetStyle } from "@/lib/export/sheetStyle";
import { plural } from "@/lib/pl";
import type { TaskDraft } from "@/lib/types";
import { KEY_HEAD_HEIGHT, KeyHead, keyBlocks, pt, SheetHeader, SheetTaskView } from "./SheetBlocks";
import { usePages, type Slot } from "./usePages";

/** Krój pliku PDF: podgląd ma łamać wiersze w tych samych miejscach co wydruk. */
const roboto = Roboto({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], style: ["normal", "italic"], preload: false });

export interface SheetItem {
  id: string;
  /** Kontrola ma uwagę: na marginesie stoi wykrzyknik. */
  problem: boolean;
}

interface Props {
  model: SheetModel;
  variant: SheetVariant;
  /** Zadania klasówki w tej samej kolejności co na arkuszu. */
  items: SheetItem[];
  /** Propozycja, o której właśnie trzeba zdecydować: widać ją na końcu arkusza tak, jak wyglądałaby po akceptacji. */
  proposal: TaskDraft | null;
  selected: string | null;
  /** Zadanie zaakceptowane przed chwilą: kładzie się na kartkę. */
  fresh: string | null;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onTakeOut: (id: string) => void;
}

const styleFor = (m: SheetModel, variant: SheetVariant): SheetStyle =>
  variant === "klucz" ? DEFAULT_SHEET_STYLE : variant === "dostosowany" ? ADAPTED_STYLE : sheetStyleOf(m.style);

/** Kartka na biurku: klasówka taka, jak wyjdzie z drukarki. Kliknięte zadanie otwiera się w panelu. */
export function SheetStage({ model, variant, items, proposal, selected, fresh, onSelect, onEdit, onMove, onTakeOut }: Props) {
  const base = useMemo(() => styleFor(model, variant), [model, variant]);
  const isKey = variant === "klucz";
  const ghost: SheetTask | null = useMemo(
    () =>
      proposal && !isKey
        ? {
            no: model.tasks.length + 1,
            type: proposal.type,
            content: proposal.content.trim(),
            options: proposal.type === "zamkniete" ? filledOptions(proposal) : undefined,
            points: proposal.points,
          }
        : null,
    [proposal, isKey, model],
  );
  const key = isKey ? keyBlocks(model) : null;
  const slots = useMemo((): Slot[] => {
    if (!isKey) return [{}, ...[...model.tasks, ...(ghost ? [ghost] : [])].map((task) => ({ task }))];
    return [{}, ...model.key.map(() => ({ lead: KEY_HEAD_HEIGHT })), { lead: KEY_HEAD_HEIGHT }, ...(model.grades ? [{}] : [])];
  }, [isKey, model, ghost]);
  const { root, starts, style: st } = usePages(slots, base, variant === "uczen");

  // Wybrane zadanie i nowa propozycja mają być widoczne bez szukania ich na kartce.
  const show = selected ?? (ghost ? "propozycja" : null);
  useEffect(() => {
    if (!show) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.current?.querySelector(`[data-task="${CSS.escape(show)}"]`)?.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
  }, [show, ghost, root]);

  const move = (id: string, dir: -1 | 1) => {
    onMove(id, dir);
    focusMovePair(() => root.current?.querySelector(`[data-task="${CSS.escape(id)}"]`), dir);
  };

  const blocks: ReactNode[] = key ?? [
    <SheetHeader key="head" m={model} st={st} />,
    ...model.tasks.map((t, i) => {
      const { id, problem } = items[i];
      const on = id === selected;
      return (
        <div key={id} className="sheet-task" data-task={id} data-on={on || undefined} data-fresh={id === fresh || undefined}>
          <button type="button" className="sheet-hit" aria-label={`Otwórz zadanie ${t.no}`} aria-pressed={on} onClick={() => onSelect(id)} />
          {problem && (
            <span className="sheet-flag" data-tip="Kontrola aplikacji ma uwagę do tego zadania" aria-hidden>
              !
            </span>
          )}
          <SheetTaskView t={t} st={st} />
          {on && (
            <div className="sheet-tools" role="group" aria-label={`Zadanie ${t.no} na kartce`}>
              <button type="button" aria-label="Wyżej na kartce" data-tip="Wyżej" data-move="-1" disabled={i === 0} onClick={() => move(id, -1)}>
                ↑
              </button>
              <button type="button" aria-label="Niżej na kartce" data-tip="Niżej" data-move="1" disabled={i === items.length - 1} onClick={() => move(id, 1)}>
                ↓
              </button>
              <button type="button" aria-label="Popraw na kartce" data-tip="Popraw" onClick={() => onEdit(id)}>
                ✎
              </button>
              <button type="button" aria-label="Zdejmij z kartki" data-tip="Zdejmij z kartki" onClick={() => onTakeOut(id)}>
                ✕
              </button>
            </div>
          )}
        </div>
      );
    }),
    ...(ghost
      ? [
          <div key="ghost" className="sheet-task sheet-ghost" data-task="propozycja" data-testid="sheet-proposal">
            <span className="sheet-ghost-tag">Tak będzie wyglądać po akceptacji</span>
            <SheetTaskView t={ghost} st={st} />
          </div>,
        ]
      : []),
  ];

  const pages = starts.map((from, i) => blocks.slice(from, starts[i + 1]));
  return (
    <div ref={root} className={`sheet-desk ${roboto.className}`} role="group" aria-label="Podgląd wydruku" data-testid="sheet">
      {pages.map((page, i) => (
        <div key={i} className="sheet-page" data-page>
          <div
            className="sheet-in"
            style={{
              padding: pt(st.margin),
              fontSize: pt(st.fontSize),
              lineHeight: (st.lineHeight ?? 1.2) * ROBOTO_LINE,
              letterSpacing: st.letterSpacing ? pt(st.letterSpacing) : undefined,
            }}
          >
            <div style={{ minHeight: pt(contentHeight(st)) }}>
              {i > 0 && slots[starts[i]]?.lead && <KeyHead />}
              {page.map((b, j) => (
                <div key={starts[i] + j} style={{ marginBottom: !isKey && starts[i] + j > 0 ? pt(st.taskGap) : undefined }}>
                  <div data-block className="flow-root">
                    {b}
                  </div>
                </div>
              ))}
              {i === 0 && !isKey && model.tasks.length === 0 && !ghost && (
                <p className="sheet-empty">Tu pojawią się zadania, które zaakceptujesz albo napiszesz.</p>
              )}
            </div>
            <p className="sheet-foot" style={{ fontSize: pt(8) }}>
              {model.title}
              {groupSuffix(model)}
              {isKey && " · klucz"} · strona {i + 1} z {pages.length}
            </p>
          </div>
        </div>
      ))}
      <p className="sheet-count">
        {pages.length} {plural(pages.length, "strona", "strony", "stron")} A4.{!isKey && model.tasks.length > 0 && " Kliknij zadanie, żeby je zmienić."}
      </p>
    </div>
  );
}
