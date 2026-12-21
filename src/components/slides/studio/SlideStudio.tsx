"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { LayoutPicker } from "../LayoutPicker";
import { SlideFields } from "../SlideFields";
import { SlidePreview } from "../SlidePreview";
import { focusText } from "./PartText";
import { StudioSlide } from "./StudioSlide";
import { Icon, StudioToolbar } from "./StudioToolbar";
import { useSlideDoc } from "./useSlideDoc";

/** Miejsce w prezentacji: punkt konspektu i jego slajd, o ile już jest. */
export interface StudioItem {
  id: string;
  no: number;
  title: string;
  slide?: SlideProposal;
}

interface Props {
  items: StudioItem[];
  openId: string;
  /** Element zaznaczony na wejściu, gdy nauczyciel kliknął go w podglądzie. */
  startPart: string | null;
  /** To, co nauczyciel wpisał o lekcji. Tam może być cytat ze źródła. */
  context: string;
  onOpen: (id: string) => void;
  onClose: () => void;
  /** Zapis w trakcie pracy, bez podejmowania decyzji. */
  onDraft: (slideId: string, draft: SlideDraft) => void;
  /** Nauczyciel przyjmuje slajd w tej postaci. */
  onAccept: (slideId: string, draft: SlideDraft) => void;
}

/** Edytor na cały ekran: z lewej wszystkie slajdy, w środku jeden duży, nad nim opcje zaznaczonego elementu. */
export function SlideStudio(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const item = props.items.find((i) => i.id === props.openId);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  if (!item?.slide) return null;
  return (
    <dialog ref={ref} className="studio" aria-label={`Edycja slajdu ${item.no}`} data-testid="slide-studio" onCancel={(e) => e.preventDefault()}>
      <Editor key={item.slide.id} {...props} item={item} slide={item.slide} />
    </dialog>
  );
}

const ADD: { kind: SlideExtra["kind"]; label: string; icon: string }[] = [
  { kind: "tekst", label: "Tekst", icon: "M4 5h12M10 5v11M7.5 16h5" },
  { kind: "ramka", label: "Ramka", icon: "M3 5h14v10H3z" },
  { kind: "strzalka", label: "Strzałka", icon: "M3 15 16 5M9.5 4.5H16.5V11" },
];

function Editor({ items, item, slide, startPart, context, onOpen, onClose, onDraft, onAccept }: Props & { item: StudioItem; slide: SlideProposal }) {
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

  // ---------- Przejścia ----------

  const leave = (to: string | null) => {
    if (to === item.id) return;
    if (missing && doc !== saved && !leaving) return setLeaving({ to });
    save();
    if (to) onOpen(to);
    else onClose();
  };
  const waiting = [...items.filter((i) => i.no > item.no), ...items.filter((i) => i.no < item.no)].find((i) => i.slide?.decision === "pending");
  const accept = () => {
    onAccept(slide.id, draft);
    setSaved(doc);
    if (waiting) onOpen(waiting.id);
  };

  const keyDown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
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
    <div ref={root} className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card px-3 py-2 sm:px-4">
        <button type="button" className="btn" onClick={() => leave(null)}>
          ← Wróć do prezentacji
        </button>
        <h2 className="text-sm font-semibold">
          Slajd {item.no} <span className="font-normal text-muted">z {items.length + 1}</span>
        </h2>
        <span className={kept ? "badge-kept" : "badge-wait"}>{kept ? "W prezentacji" : "Czeka na Twoją decyzję"}</span>
        <p className="min-w-0 flex-1 basis-40 text-sm text-muted" role="status" data-testid="studio-status">
          {notice || status}
        </p>
        <div className="flex items-center gap-1">
          <button type="button" className="tool" title="Cofnij (Ctrl+Z)" aria-label="Cofnij" disabled={!canUndo} onClick={undo}>
            <Icon d="M7 4 3 8l4 4M3 8h9a5 5 0 0 1 0 10h-2" />
          </button>
          <button type="button" className="tool" title="Ponów (Ctrl+Y)" aria-label="Ponów" disabled={!canRedo} onClick={redo}>
            <Icon d="m13 4 4 4-4 4M17 8H8a5 5 0 0 0 0 10h2" />
          </button>
          {!kept && (
            <button type="button" className="btn btn-accept ml-1" disabled={!!missing} onClick={accept}>
              {changed ? "✓ Akceptuj moją wersję" : problems > 0 ? "✓ Akceptuj mimo uwag" : "✓ Akceptuj"}
            </button>
          )}
        </div>
      </header>

      {leaving && (
        <div role="alertdialog" aria-label="Slajd jest niedokończony" className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-4 py-2 text-sm">
          <p>
            <strong>Slajd jest niedokończony.</strong> {missing}
          </p>
          <button type="button" className="btn-primary" autoFocus onClick={() => setLeaving(null)}>
            Dokończę
          </button>
          <button type="button" className="btn" onClick={() => (leaving.to ? onOpen(leaving.to) : onClose())}>
            Wyjdź bez ostatnich zmian
          </button>
        </div>
      )}

      <div className="studio-body">
        <Strip items={items} current={item.id} onGo={leave} />
        <main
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
          <p className="hidden text-center text-xs text-muted lg:block">
            Enter dodaje następny element, Esc kończy pisanie, Delete usuwa zaznaczony, Ctrl+Z cofa.
          </p>
        </main>
        <aside className="studio-panel" aria-label="Układ i dodatki">
          <LayoutPicker value={doc.body.layout} onChange={(to) => change({ doc: setLayout(doc, to), select: null })} />
          <div className="space-y-1.5">
            <p className="text-sm">Dodaj na slajd</p>
            <div className="flex flex-wrap gap-1.5">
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
            {selected && extraOf(doc, selected) && <p className="text-xs text-muted">Przeciągnij element w dowolne miejsce. Niebieskie kropki zmieniają rozmiar.</p>}
          </div>
          <TruthBox checks={checks} />
          <Fold title="Treść w polach" hint="to samo co na slajdzie, w zwykłych polach" open={narrow} testId="studio-fields">
            <label className="block text-sm">
              Tytuł slajdu
              <input className="input" value={doc.title} onChange={(e) => update({ ...doc, title: e.target.value }, "text:title")} />
            </label>
            <SlideFields body={doc.body} onChange={(body) => update(replaceBody(doc, body), "fields")} />
          </Fold>
          <label className="block text-sm">
            Notatki dla Ciebie (nie widać ich na slajdzie)
            <textarea className="input min-h-20" value={doc.notes} onChange={(e) => update({ ...doc, notes: e.target.value }, "notes")} />
          </label>
          {changed && (
            <button type="button" className="btn" onClick={() => change({ doc: openSlide(slide.original), select: null })}>
              Wróć do wersji AI
            </button>
          )}
          <p className="text-xs text-muted">Zmiany zapisują się same. {kept ? "Ten slajd jest już w prezentacji." : "Do prezentacji slajd trafi dopiero po Twojej akceptacji."}</p>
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

/** Miniatury wszystkich slajdów. Slajd bez propozycji jest tylko podpisem. */
function Strip({ items, current, onGo }: { items: StudioItem[]; current: string; onGo: (id: string) => void }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);
  return (
    <nav className="studio-strip" aria-label="Slajdy">
      <ol ref={ref}>
        {items.map((i) => (
          <li key={i.id} className="relative">
            {i.slide ? (
              <>
                <div inert>
                  <SlidePreview draft={i.slide.draft} />
                </div>
                <button
                  type="button"
                  className="studio-thumb"
                  aria-current={i.id === current || undefined}
                  aria-label={`Slajd ${i.no}: ${i.slide.draft.title}${isKeptSlide(i.slide) ? "" : ", czeka na decyzję"}`}
                  onClick={() => onGo(i.id)}
                />
                <span className="studio-no" data-kept={isKeptSlide(i.slide) || undefined}>
                  {isKeptSlide(i.slide) ? "✓ " : ""}
                  {i.no}
                </span>
              </>
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-md border border-dashed border-border p-1 text-center text-xs text-muted">
                Slajd {i.no}: jeszcze bez propozycji
              </div>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
