"use client";

import { useEffect, useRef, useState } from "react";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import * as ops from "@/lib/exams/ops";
import { newId } from "@/lib/exams/store";
import type { Exam, TaskType, TeacherProfile } from "@/lib/types";

/** Zmiana klasówki: każda idzie przez czystą funkcję z lib/exams/ops.ts. */
export type Up = (fn: (e: Exam) => Exam) => void;

export type Gen = ReturnType<typeof useGenerator>;

/** Najwięcej pominiętych fragmentów w jednej prośbie: więcej propozycji naraz trudno przejrzeć. */
export const MAX_FOCUS = 8;

/** Napis na głównym przycisku: z tekstem lekcji mówi, że zadania będą z tego tekstu. */
export const askLabel = (withMaterial: boolean, more: boolean) =>
  withMaterial
    ? more
      ? "Poproś o kolejne zadania z tekstu"
      : "Poproś AI o zadania z tekstu lekcji"
    : more
      ? "Poproś o kolejne propozycje"
      : "Poproś AI o propozycje";

const isDefaultTitle = (title: string) => !title.trim() || title.trim() === "Nowa klasówka";
const capitalize = (t: string) => t.charAt(0).toLocaleUpperCase("pl") + t.slice(1);

/**
 * Prośba do AI o zadania. Stan jest tu, a nie w formularzu, bo widać go w dwóch miejscach:
 * przycisk u góry i postęp w kolumnie propozycji.
 */
export function useGenerator(exam: Exam, profile: TeacherProfile, up: Up, inboxRef: React.RefObject<HTMLDivElement | null>) {
  const [count, setCount] = useState(5);
  const [types, setTypes] = useState<TaskType[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  /** Fragmenty tekstu lekcji z ostatniej prośby: „Spróbuj jeszcze raz” prosi o to samo. */
  const lastFocus = useRef<string[] | undefined>(undefined);
  /** Ile propozycji AI właśnie układa (przy prośbie o pominięte fragmenty: tyle, ile fragmentów). */
  const [asked, setAsked] = useState(count);
  const activeTypes = types ?? profile.taskTypes;
  const hasItems = exam.items.some((p) => !ops.isOwn(p));

  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [busy]);

  /** Przewija do propozycji, gdy nie są widoczne: nauczyciel ma od razu zobaczyć, że coś się dzieje. */
  function showInbox() {
    const el = inboxRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.top >= 0 && box.top < window.innerHeight * 0.6) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }

  /** `focus`: fragmenty tekstu lekcji bez zadań; AI układa wtedy po jednym zadaniu z każdego (najwyżej 8). */
  async function generate(focus?: string[]) {
    lastFocus.current = focus;
    const n = focus?.length ? Math.min(focus.length, MAX_FOCUS) : count;
    setAsked(n);
    setError("");
    setSeconds(0);
    setBusy(true);
    requestAnimationFrame(showInbox);
    const topic = exam.topic.trim();
    const material = exam.material?.trim();
    try {
      const drafts = await getProvider().proposeTasks({
        topic: exam.topic,
        count: n,
        types: activeTypes,
        profile: profileForMaterial(profile, exam),
        ...ops.aiMemory(exam),
        ...(material ? { material, ...(focus?.length ? { focus: focus.slice(0, MAX_FOCUS) } : {}) } : {}),
      });
      up((e) => ({
        ...ops.append(e, drafts.map((d) => ops.newProposal(newId(), d))),
        // Klasówka bez własnego tytułu dostaje temat: na wydruku i na liście lepiej niż „Nowa klasówka”.
        title: isDefaultTitle(e.title) && topic ? capitalize(topic) : e.title,
      }));
      requestAnimationFrame(() => {
        showInbox();
        document.getElementById("proposals-heading")?.focus({ preventScroll: true });
      });
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  /** Do prośby wystarczy temat albo tekst lekcji: z samego tekstu AI też wie, o czym ma być klasówka. */
  const ready = Boolean(exam.topic.trim() || exam.material?.trim());

  const retry = () => generate(lastFocus.current);

  return { count, setCount, activeTypes, setTypes, busy, error, seconds, hasItems, ready, generate, retry, asked };
}
