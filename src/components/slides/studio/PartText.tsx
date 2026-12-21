"use client";

import { useLayoutEffect, useRef } from "react";

interface Props {
  part: string;
  value: string;
  label: string;
  hint: string;
  /** Kolor zakreślacza pod literami. */
  mark?: string;
  /** Cytat: cudzysłów rysuje CSS, żeby nie trzeba go było pisać ani pilnować. */
  quote?: boolean;
  onText: (text: string) => void;
  onLines: (lines: string[]) => void;
}

/** Miejsce kursora w tekście pola: [początek, koniec] zaznaczenia. */
export function caretOf(el: HTMLElement): [number, number] {
  const sel = window.getSelection();
  if (!sel?.rangeCount || !el.contains(sel.anchorNode)) return [el.textContent?.length ?? 0, el.textContent?.length ?? 0];
  const range = sel.getRangeAt(0);
  const until = (node: Node, offset: number) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    r.setEnd(node, offset);
    return r.toString().length;
  };
  return [until(range.startContainer, range.startOffset), until(range.endContainer, range.endOffset)];
}

/** Stawia kursor na końcu tekstu. */
export function focusText(el: HTMLElement) {
  el.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/** Znaki, od których zaczynają się punkty wklejane z Worda albo ze strony. */
const BULLET = /^\s*(?:[•·●▪‣*–—-]|\d{1,2}[.)])\s+/;

/**
 * Tekst na slajdzie, w którym się pisze. React nie rysuje jego treści, tylko wpisuje ją, gdy różni się od tego,
 * co widać (np. po „Cofnij”). Dzięki temu kursor nie skacze przy pisaniu.
 */
export function PartText({ part, value, label, hint, mark, quote, onText, onLines }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.textContent === value) return;
    el.textContent = value;
    if (document.activeElement === el) focusText(el);
  }, [value]);
  return (
    <span className="block">
      <span
        ref={ref}
        className="part-text"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        tabIndex={0}
        spellCheck
        lang="pl"
        aria-label={label}
        data-edit={part}
        data-hint={hint}
        data-quote={quote || undefined}
        style={mark ? { display: "inline", background: mark, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" } : undefined}
        onInput={(e) => {
          const el = e.currentTarget;
          // Firefox po skasowaniu wszystkiego zostawia w polu pusty znacznik i podpowiedź by nie wróciła.
          if (!el.textContent && el.firstChild) el.replaceChildren();
          onText(el.textContent ?? "");
        }}
        onDrop={(e) => e.preventDefault()}
        onPaste={(e) => {
          e.preventDefault();
          const lines = e.clipboardData.getData("text/plain").split(/\r?\n/).map((l) => l.replace(BULLET, "").trim()).filter(Boolean);
          if (lines.length > 1) onLines(lines);
          else if (lines.length) document.execCommand("insertText", false, lines[0]);
        }}
      />
    </span>
  );
}
