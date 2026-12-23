"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KIND_LABELS, type MaterialKind } from "@/lib/materials";

export interface Step<Id extends string = string> {
  id: Id;
  label: string;
  /** Krok zrobiony: ptaszek przy numerze. */
  done?: boolean;
  /** Ile decyzji czeka w tym kroku (żółty licznik). */
  waiting?: number;
}

interface Props<Id extends string> {
  /** Rodzaj materiału: od niego zależy kolor blatu. */
  area: MaterialKind;
  back: { href: string; label: string };
  title: { value: string; label: string; onChange: (value: string) => void };
  /** Jedna linia pod tytułem, np. „Klasówka · historia · 2 LO”. */
  meta: string;
  /** Przełączniki widoku na blacie. Na telefonie widać je tylko przy blacie. */
  tools?: ReactNode;
  /** Główne działanie materiału w prawym górnym rogu (pobranie). */
  action?: ReactNode;
  steps: Step<Id>[];
  step: Id;
  onStep: (id: Id) => void;
  /** Zawartość panelu dla bieżącego kroku. */
  children: ReactNode;
  /** To, co leży na blacie: kartka, slajd, scena. */
  stage: ReactNode;
  /** Jak nazwać blat na telefonie, np. „kartkę”: „Zobacz kartkę”. */
  stageName: string;
  /** Krótki stan materiału przy przycisku na telefonie, np. „2 zadania”. */
  stageNote?: string;
  /** Zmiana tej wartości wraca na telefonie z blatu do panelu (np. po kliknięciu zadania na kartce). */
  panelKey?: string | null;
  /** To samo w drugą stronę: na telefonie pokazuje blat (np. gdy AI ułożyło konspekt, który jest na kartce). */
  stageKey?: string | null;
}

/**
 * Warsztat: jeden układ dla klasówki, prezentacji i filmiku. Po lewej (na telefonie na całym ekranie) panel
 * z tymi samymi trzema krokami, po prawej na blacie to, co powstaje. Nauczyciel uczy się go raz.
 */
export function Workbench<Id extends string>(props: Props<Id>) {
  const { area, back, title, meta, tools, action, steps, step, onStep, children, stage, stageName, stageNote, panelKey, stageKey } = props;
  const [show, setShow] = useState<"panel" | "stage">("panel");
  const panel = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const heading = `${KIND_LABELS[area].one}: ${title.value.trim() || "bez tytułu"}`;
  const [seen, setSeen] = useState({ panelKey, stageKey });
  if (panelKey !== seen.panelKey || stageKey !== seen.stageKey) {
    setSeen({ panelKey, stageKey });
    if (panelKey && panelKey !== seen.panelKey) setShow("panel");
    else if (stageKey && stageKey !== seen.stageKey) setShow("stage");
  }

  // Każdy krok zaczyna się od góry, nie w połowie poprzedniego, i panel, i blat.
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    panel.current?.scrollTo({ top: 0 });
    table.current?.scrollTo({ top: 0 });
    // Przycisk w treści („Dalej: wydruk”) znikł razem z poprzednim krokiem: klawiatura zaczyna od nowego panelu.
    if (document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
  }, [step]);

  // Karta przeglądarki nazywa się tak jak materiał. Po wyjściu wraca nazwa strony, chyba że już zmieniła ją inna.
  useEffect(() => {
    const before = document.title;
    const own = `${heading} · PoGodzinach`;
    document.title = own;
    return () => {
      if (document.title === own) document.title = before;
    };
  }, [heading]);

  return (
    <div className="bench" data-area={area} data-show={show}>
      <h1 className="sr-only">{heading}</h1>
      <header className="bench-top">
        <Link href={back.href} className="bench-back" aria-label={`Wróć: ${back.label}`} data-tip={back.label}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M19 12H5.5M11.5 5.5 5 12l6.5 6.5" />
          </svg>
        </Link>
        <div className="min-w-0 flex-1">
          <input
            autoComplete="off"
            className="bench-title"
            aria-label={title.label}
            placeholder={title.label}
            value={title.value}
            onChange={(e) => title.onChange(e.target.value)}
          />
          <p className="bench-meta">{meta}</p>
        </div>
        {tools && <div className="bench-tools">{tools}</div>}
        {action}
      </header>

      <div className="bench-body">
        <div className="panel bench-panel">
          <nav aria-label="Etapy">
            <ol className="steps">
              {steps.map((s, i) => (
                <li key={s.id} className="min-w-0">
                  <button type="button" className="step w-full" aria-current={s.id === step ? "step" : undefined} onClick={() => onStep(s.id)}>
                    <span className="step-no">
                      krok {i + 1}
                      {s.done && (
                        <span className="step-done" aria-label="gotowe">
                          ✓
                        </span>
                      )}
                      {!!s.waiting && (
                        <span className="tally">
                          {s.waiting}
                          <span className="sr-only"> czeka na Ciebie</span>
                        </span>
                      )}
                    </span>
                    <span className="step-label">{s.label}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <div ref={panel} className="bench-scroll" tabIndex={-1}>
            {children}
          </div>
        </div>
        {/* Długą kartkę da się przewinąć z klawiatury także wtedy, gdy nie ma na niej nic do kliknięcia. */}
        <div ref={table} className="bench-stage" role="region" aria-label="Podgląd na biurku" tabIndex={0}>
          {stage}
        </div>
      </div>

      <div className="bench-flip">
        <button type="button" className="btn-desk" onClick={() => setShow((s) => (s === "panel" ? "stage" : "panel"))}>
          {show === "panel" ? `Zobacz ${stageName}${stageNote ? ` · ${stageNote}` : ""}` : "← Wróć do pracy"}
        </button>
      </div>
    </div>
  );
}

/** Przełącznik widoku na blacie. */
export function Segments<Id extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: Id; label: string }[];
  value: Id;
  onChange: (id: Id) => void;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
