"use client";

import { useCallback, useReducer } from "react";
import type { SlideDoc } from "@/lib/presentations/parts";

interface History {
  past: SlideDoc[];
  doc: SlideDoc;
  future: SlideDoc[];
  /** Co i kiedy zmieniło się ostatnio. Litery pisane jedna po drugiej w tym samym miejscu to jeden krok „Cofnij”. */
  tag: string;
  at: number;
}

type Action = { type: "set"; doc: SlideDoc; tag: string; at: number } | { type: "undo" } | { type: "redo" };

const MAX_STEPS = 100;
const PAUSE = 1200;

function step(h: History, a: Action): History {
  if (a.type === "undo") {
    const doc = h.past.at(-1);
    return doc ? { past: h.past.slice(0, -1), doc, future: [h.doc, ...h.future], tag: "", at: 0 } : h;
  }
  if (a.type === "redo") {
    const [doc, ...future] = h.future;
    return doc ? { past: [...h.past, h.doc], doc, future, tag: "", at: 0 } : h;
  }
  if (a.doc === h.doc) return h;
  const joined = a.tag !== "" && a.tag === h.tag && a.at - h.at < PAUSE;
  return { past: joined ? h.past : [...h.past, h.doc].slice(-MAX_STEPS), doc: a.doc, future: [], tag: a.tag, at: a.at };
}

/** Treść edytowanego slajdu z cofaniem i ponawianiem. */
export function useSlideDoc(open: () => SlideDoc) {
  const [h, dispatch] = useReducer(step, null, () => ({ past: [], doc: open(), future: [], tag: "", at: 0 }));
  /** `tag`: podaj przy pisaniu, żeby kolejne litery złączyły się w jeden krok. */
  const set = useCallback((doc: SlideDoc, tag = "") => dispatch({ type: "set", doc, tag, at: Date.now() }), []);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);
  return { doc: h.doc, set, undo, redo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}
