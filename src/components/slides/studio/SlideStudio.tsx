"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Strip, type StripItem } from "@/components/bench/Strip";
import { Fold } from "@/components/Fold";
import { useTheme } from "@/components/looks/ThemeContext";
import { TruthBox } from "@/components/TruthBox";
import { countChecks } from "@/lib/animation/truth";
import { newId } from "@/lib/collection";
import { checkSlide } from "@/lib/presentations/check";
import { isKeptSlide, sameDraft } from "@/lib/presentations/ops";
import {
  addExtra, addLabel, addToList, canAdd, closeSlide, extraOf, hasPart, MAX_EXTRAS, missingIn, openSlide, replaceBody, setLayout, setLook,
  type Change, type SlideDoc,
} from "@/lib/presentations/parts";
import { bodyArea, drawnText, drawSlide, takenAreas } from "@/lib/presentations/shapes";
import type { SlideDraft, SlideExtra, SlideProposal } from "@/lib/types";
import { nextWaiting, type SlideEntry } from "../deck";
import { LayoutPicker } from "../LayoutPicker";
import { SlideFields } from "../SlideFields";
import { focusText } from "./PartText";
import { StudioSlide } from "./StudioSlide";
import { Icon, StudioToolbar } from "./StudioToolbar";
import { useSlideDoc } from "./useSlideDoc";

interface Props {
  entries: SlideEntry[];
  /** Ta sama taśma co w kroku 2. */
  strip: StripItem[];
  openId: string;
  /** Element zaznaczony na wejściu, gdy nauczyciel kliknął go w podglądzie. */
  startPart: string | null;
  /** To, co nauczyciel wpisał o lekcji. Tam może być cytat ze źródła. */
  context: string;
  onOpen: (id: string) => void;
  /** Zamyka edytor i zostawia w kroku 2 wskazany slajd. */
  onClose: (select: string) => void;
  /** Zapis w trakcie pracy, bez podejmowania decyzji. */
  onDraft: (slideId: string, draft: SlideDraft) => void;
  /** Nauczyciel przyjmuje slajd w tej postaci. */
  onAccept: (slideId: string, draft: SlideDraft) => void;
}

/** Tryb poprawiania na cały ekran, ciąg dalszy warsztatu: panel z lewej, na blacie duży slajd i taśma. */
export function SlideStudio(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const entry = props.entries.find((e) => e.id === props.openId);
  // Tryb deweloperski Reacta zamyka i otwiera dialog drugi raz, więc trzeba oddać kursor tam, gdzie stał.
  const caret = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    if (caret.current?.dataset.edit) focusText(caret.current);
    return () => {
      caret.current = dialog?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
      dialog?.close();
    };
  }, []);
  if (!entry?.slide) return null;
  return (
    <dialog ref={ref} className="studio" aria-label={`Edycja slajdu ${entry.no}`} data-testid="slide-studio" onCancel={(e) => e.preventDefault()}>
      <Editor key={entry.slide.id} {...props} entry={entry} slide={entry.slide} />
    </dialog>
  );
}

const ADD: { kind: SlideExtra["kind"]; label: string; icon: string }[] = [
  { kind: "tekst", label: "Tekst", icon: "M4 5h12M10 5v11M7.5 16h5" },
  { kind: "ramka", label: "Ramka", icon: "M3 5h14v10H3z" },
  { kind: "strzalka", label: "Strzałka", icon: "M3 15 16 5M9.5 4.5H16.5V11" },
];

function Editor({ entries, strip, entry, slide, startPart, context, onOpen, onClose, onDraft, onAccept }: Props & { entry: SlideEntry; slide: SlideProposal }) {
  const theme = useTheme();
  const { doc, set, undo, redo, canUndo, canRedo } = useSlideDoc(() => openSlide(slide.draft));
  const [chosen, setChosen] = useState<string | null>(() => (startPart && hasPart(doc, startPart) ? startPart : null));
  /** Element mógł zniknąć (np. po „Cofnij”), a wtedy nic nie jest zaznaczone. */
  const selected = chosen && hasPart(doc, chosen) ? chosen : null;
  const [notice, setNotice] = useState("");
  /** Dokąd nauczyciel chciał przejść, gdy slajd jest jeszcze niedokończony. */
  const [leaving, setLeaving] = useState<{ to: string | null } | null>(null);
  const [saved, setSaved] = useState(doc);
  /** Na telefonie litery na slajdzie są małe, więc pola z treścią są od razu rozwinięte. */
  const [narrow] = useState(() => window.matchMedia("(max-width: 63.99rem)").matches);
  const root = useRef<HTMLDivElement>(null);
  const focusOn = useRef<string | null>(startPart);

  const missing = missingIn(doc);
  const draft = useMemo(() => closeSlide(doc, slide.draft), [doc, slide.draft]);
  const checks = useMemo(() => checkSlide(draft, theme, context), [draft, theme, context]);
  const kept = isKeptSlide(slide);
  const changed = !sameDraft(draft, slide.original);
  const problems = countChecks(checks).problem;

  // ---------- Zapis ----------

  const unsaved = doc !== saved && !missing;
  const save = () => {
    if (!unsaved) return;
    onDraft(slide.id, draft);
    setSaved(doc);
  };
  // Zapis chwilę po ostatniej zmianie, żeby nie przeliczać całej prezentacji przy każdej literze.
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    if (!unsaved) return;
    const timer = setTimeout(() => latest.current(), 500);
    return () => clearTimeout(timer);
  }, [unsaved, doc]);
  // Zamknięcie karty albo „Wstecz” w przeglądarce nie może zgubić ostatnich liter.
  useEffect(() => {
    const flush = () => latest.current();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  // ---------- Zmiany ----------

  const update = (next: SlideDoc, tag?: string) => {
    setNotice("");
    set(next, tag);
  };
  const change = (c: Change) => {
    update(c.doc);
    setChosen(c.select);
    focusOn.current = c.select;
  };
  const focusPart = useCallback((part: string) => {
    focusOn.current = part;
    setChosen(part);
    // Ten sam element: stan się nie zmieni, więc fokus stawiamy od razu.
    placeCaret(root.current, focusOn);
  }, []);
  useEffect(() => placeCaret(root.current, focusOn));

  const drawing = drawSlide(doc, theme, true);
  const add = (kind: SlideExtra["kind"]) => {
    const next = addExtra(doc, kind, newId(), [...takenAreas(drawing), ...takenAreas({ ...drawing, title: drawing.title, points: null, shapes: drawing.extras })], bodyArea(theme));
    if (next) change(next);
    else setNotice(`Na jednym slajdzie mieści się najwyżej ${MAX_EXTRAS} własnych elementów.`);
  };

  // ---------- Fokus ----------

  /** Element, z którego Alt+F10 przeszło do paska. */
  const cameFrom = useRef<HTMLElement | null>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  // Po wejściu z taśmy na inny slajd fokus staje na tym slajdzie na taśmie.
  useEffect(() => {
    const dialog = root.current?.closest("dialog");
    if (dialog?.contains(document.activeElement) && document.activeElement !== dialog) return;
    root.current?.querySelector<HTMLElement>('.strip-item[aria-current="true"]')?.focus({ preventScroll: true });
  }, []);
  // Przycisk, który właśnie zniknął albo zgasł (Usuń, Cofnij, Wróć do wersji AI), oddaje fokus paskowi albo slajdowi.
  useEffect(() => {
    const el = lastFocused.current;
    if (!el || (el.isConnected && !el.matches(":disabled"))) return;
    const active = document.activeElement;
    if (active && active !== el && active !== document.body && active.tagName !== "DIALOG") return;
    lastFocused.current = null;
    const target = root.current?.querySelector<HTMLElement>(".studio-toolbar button:not(:disabled)") ?? root.current?.querySelector<HTMLElement>(".studio-slide");
    target?.focus({ preventScroll: true });
  });

  // ---------- Przejścia ----------

  /** Slajd tytułowy i puste punkty nie mają czego poprawiać, więc prowadzą z powrotem do kroku 2. */
  const go = (to: string | null) => {
    if (to && entries.some((e) => e.id === to && e.slide)) onOpen(to);
    else onClose(to ?? entry.id);
  };
  const leave = (to: string | null) => {
    if (to === entry.id) return;
    if (missing && doc !== saved && !leaving) return setLeaving({ to });
    save();
    go(to);
  };
  const waiting = nextWaiting(entries, entry.id);
  const accept = () => {
    onAccept(slide.id, draft);
    setSaved(doc);
    // Decyzja zapadła: wracamy do widoku decyzji, do następnego slajdu, który czeka.
    onClose(waiting?.id ?? entry.id);
  };

  const keyDown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    const inBar = !!(e.target as HTMLElement).closest?.(".studio-toolbar");
    if (e.altKey && e.key === "F10") {
      const tool = selected && root.current?.querySelector<HTMLElement>(".studio-toolbar button:not(:disabled)");
      if (!tool) return;
      e.preventDefault();
      if (!inBar) cameFrom.current = e.target as HTMLElement;
      tool.focus();
    } else if (e.key === "Escape" && inBar && selected) {
      e.preventDefault();
      const back = cameFrom.current;
      if (back?.isConnected && back.closest(`[data-part="${CSS.escape(selected)}"]`)) {
        if (back.dataset.edit) focusText(back);
        else back.focus();
      } else focusPart(selected);
    } else if (e.ctrlKey || e.metaKey) {
      const text = selected ? drawnText(drawing, selected) : undefined;
      const act = key === "z" ? (e.shiftKey ? redo : undo) : key === "y" ? redo : null;
      const onSlide = !!(e.target as HTMLElement).closest?.("[data-part]");
      if (act) {
        e.preventDefault();
        act();
      } else if (onSlide && (key === "b" || key === "i" || key === "u")) {
        e.preventDefault();
        if (!selected || !text || key === "u") return;
        update(setLook(doc, selected, key === "b" ? { bold: !text.bold } : { italic: !text.italic }));
      }
    } else if (e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      if (leaving) setLeaving(null);
      else if (selected) setChosen(null);
      else leave(null);
    }
  };
  // Skróty działają na całym ekranie edytora, także gdy kursor nie stoi w żadnym polu.
  const shortcuts = useRef(keyDown);
  useEffect(() => {
    shortcuts.current = keyDown;
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => shortcuts.current(e);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);

  const status = missing ? `Jeszcze niezapisane. ${missing}` : unsaved ? "Zapisuję…" : canUndo ? "Zapisane" : "";
  return (
    <div ref={root} className="flex h-full min-h-0 flex-col" onFocus={(e) => (lastFocused.current = e.target as HTMLElement)}>
      <header className="studio-top">
        <button type="button" className="btn-desk max-lg:btn-icon" onClick={() => leave(null)}>
          ← <span className="max-lg:sr-only">Wróć do prezentacji</span>
        </button>
        <h2 className="text-lg whitespace-nowrap sm:text-xl">
          Slajd {entry.no} <span className="font-normal text-muted max-sm:sr-only">z {entries.length + 1}</span>
        </h2>
        {/* Gdy jest ciasno, „czeka” mówi już sam przycisk akceptacji obok. */}
        <span className={kept ? "badge-kept" : "badge-wait max-md:sr-only"}>{kept ? "W prezentacji" : "Czeka na Twoją decyzję"}</span>
        <p className={`min-w-0 flex-1 text-muted ${notice || missing ? "max-lg:order-last max-lg:basis-full" : "basis-0 truncate max-sm:sr-only"}`} role="status" data-testid="studio-status">
          {notice || status}
        </p>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <button type="button" className="btn-desk btn-icon" data-tip="Cofnij (Ctrl+Z)" aria-label="Cofnij" disabled={!canUndo} onClick={undo}>
            <Icon d="M7 4 3 8l4 4M3 8h9a5 5 0 0 1 0 10h-2" />
          </button>
          <button type="button" className="btn-desk btn-icon" data-tip="Ponów (Ctrl+Y)" aria-label="Ponów" disabled={!canRedo} onClick={redo}>
            <Icon d="m13 4 4 4-4 4M17 8H8a5 5 0 0 0 0 10h2" />
          </button>
          {!kept && (
            <button type="button" className="btn-go whitespace-nowrap max-sm:px-3" disabled={!!missing} onClick={accept}>
              ✓ Akceptuj
              {(changed || problems > 0) && <span className="max-sm:sr-only">{changed ? " moją wersję" : " mimo uwag"}</span>}
            </button>
          )}
        </div>
      </header>

      {leaving && (
        <div role="alertdialog" aria-label="Slajd jest niedokończony" className="flex flex-wrap items-center gap-2 bg-card px-4 py-2">
          <p>
            <strong>Slajd jest niedokończony.</strong> {missing}
          </p>
          <button type="button" className="btn-primary" autoFocus onClick={() => setLeaving(null)}>
            Dokończę
          </button>
          <button type="button" className="btn" onClick={() => go(leaving.to)}>
            Wyjdź bez ostatnich zmian
          </button>
        </div>
      )}

      <div className="studio-body">
        <div
          className="studio-stage"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setChosen(null);
          }}
        >
          <StudioToolbar doc={doc} theme={theme} selected={selected} onDoc={update} onChange={change} />
          <div className="studio-paper">
            <StudioSlide
              doc={doc}
              theme={theme}
              selected={selected}
              onSelect={setChosen}
              onDoc={update}
              onChange={change}
              onFocusPart={focusPart}
              onNotice={setNotice}
            />
          </div>
          <p className="studio-keys">
            Enter dodaje element, Esc kończy pisanie, Delete usuwa, Ctrl+Z cofa. Alt+F10 otwiera opcje elementu, Esc z nich wraca.
          </p>
          <div className="min-w-0">
            <Strip label="Slajdy" one="Slajd" items={strip} current={entry.id} onSelect={leave} />
          </div>
        </div>
        <aside className="panel studio-panel" aria-label="Układ i dodatki">
          <div className="space-y-2">
            <p className="font-bold">Dodaj na slajd</p>
            <div className="flex flex-wrap gap-2">
              {addLabel(doc.body) && (
                <button
                  type="button"
                  className="btn"
                  disabled={!canAdd(doc.body)}
                  onClick={() => {
                    const next = addToList(doc, selected);
                    if (next) change(next);
                  }}
                >
                  + {addLabel(doc.body)}
                </button>
              )}
              {ADD.map((a) => (
                <button key={a.kind} type="button" className="btn" onClick={() => add(a.kind)}>
                  <Icon d={a.icon} /> {a.label}
                </button>
              ))}
            </div>
            {selected && extraOf(doc, selected) && <p className="text-sm text-muted">Przeciągnij element w dowolne miejsce. Niebieskie kropki zmieniają rozmiar.</p>}
          </div>
          <LayoutPicker value={doc.body.layout} onChange={(to) => change({ doc: setLayout(doc, to), select: null })} />
          <TruthBox checks={checks} />
          <div>
            <Fold title="Treść w polach" hint="to samo co na slajdzie" open={narrow} testId="studio-fields">
              <label className="block">
                Tytuł slajdu
                <input autoComplete="off" className="input mt-1" value={doc.title} onChange={(e) => update({ ...doc, title: e.target.value }, "text:title")} />
              </label>
              <SlideFields body={doc.body} onChange={(body) => update(replaceBody(doc, body), "fields")} />
            </Fold>
          </div>
          <label className="block">
            <span className="font-bold">Notatki dla Ciebie</span> <span className="text-sm text-muted">(nie widać ich na slajdzie)</span>
            <textarea className="input mt-1 min-h-20" value={doc.notes} onChange={(e) => update({ ...doc, notes: e.target.value }, "notes")} />
          </label>
          {changed && (
            <button type="button" className="btn" onClick={() => change({ doc: openSlide(slide.original), select: null })}>
              Wróć do wersji AI
            </button>
          )}
          <p className="text-sm text-muted">Zmiany zapisują się same. {kept ? "Ten slajd jest już w prezentacji." : "Slajd trafi do prezentacji po Twojej akceptacji."}</p>
        </aside>
      </div>
    </div>
  );
}

/** Stawia kursor w elemencie, o który poprosiła ostatnia zmiana. Strzałka nie ma tekstu, więc dostaje sam fokus. */
function placeCaret(root: HTMLElement | null, wanted: { current: string | null }) {
  const part = wanted.current;
  if (!part || !root) return;
  const text = root.querySelector<HTMLElement>(`[data-edit="${CSS.escape(part)}"]`);
  const box = root.querySelector<HTMLElement>(`.studio-arrow[data-part="${CSS.escape(part)}"]`);
  if (text) focusText(text);
  else box?.focus();
  if (text || box) wanted.current = null;
}
