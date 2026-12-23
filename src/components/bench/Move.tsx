"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { firstField, focusOn } from "./focus";

interface Props {
  testId?: string;
  /** Prawa strona żółtego paska: „została 1 z 3”. */
  progress?: string;
  /** Treść propozycji, uwagi kontroli, „dlaczego”. */
  children: ReactNode;
  /** Kontrola znalazła problem: przycisk mówi wprost, że akceptujesz mimo uwag. */
  problems?: boolean;
  /** Nie da się przyjąć (np. kod sceny ma błąd): przycisk jest wyłączony, a powód widać w treści. */
  cannotAccept?: boolean;
  onAccept: () => void;
  onEdit: () => void;
  /** Odrzucenie z powodem i prośbą do AI o następną propozycję. */
  onReject: (reason: string) => void;
  /** Odrzucenie bez proszenia o następną. Brak pola: nie ma takiego przycisku. */
  onRejectOnly?: (reason: string) => void;
  /** „inne” (zadanie), „inny” (slajd), „inną” (scenę). */
  another: string;
  /** Trwa poprawianie: w środku jest formularz z własnymi przyciskami. */
  editing?: boolean;
  /** Żółty pasek: po decyzji fokus przechodzi na następną propozycję. */
  headRef?: Ref<HTMLElement>;
}

/**
 * „Twój ruch”: jedna propozycja AI i trzy równorzędne decyzje. Ten sam element w klasówce,
 * prezentacji i filmiku. Przyciski mają tę samą wielkość i kolor, żeby wygląd nie popychał do akceptowania.
 */
export function Move({ testId, progress, children, problems, cannotAccept, onAccept, onEdit, onReject, onRejectOnly, another, editing, headRef }: Props) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const close = () => {
    setRejecting(false);
    setReason("");
  };

  /**
   * Trzy przyciski znikają, gdy otwiera się formularz, i wracają po anulowaniu. Fokus idzie wtedy do pierwszego pola,
   * a z powrotem na przycisk, który formularz otworzył. Gdy formularz sam ustawił fokus, zostaje tam, gdzie jest.
   */
  const root = useRef<HTMLElement>(null);
  const shown = editing ? "edit" : rejecting ? "reject" : null;
  const before = useRef(shown);
  useEffect(() => {
    const was = before.current;
    before.current = shown;
    if (was === shown || document.activeElement !== document.body) return;
    focusOn(shown ? firstField(root.current?.querySelector(".move-body")) : root.current?.querySelector<HTMLElement>(`.btn-${was}`));
  }, [shown]);

  return (
    <section ref={root} className="move" data-testid={testId} aria-label="Propozycja AI, czeka na Twoją decyzję">
      <header ref={headRef} className="move-head" tabIndex={-1}>
        <strong>{editing ? "Poprawiasz" : "Twój ruch"}</strong>
        {progress && <span>{progress}</span>}
      </header>
      <div className="move-body">
        {children}
        {rejecting && !editing && (
          <form
            className="space-y-2 border-t-2 border-border pt-3"
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
            }}
            onSubmit={(e) => {
              e.preventDefault();
              onReject(reason.trim());
              close();
            }}
          >
            <label className="block font-semibold">
              Co jest nie tak?
              <input
                autoComplete="off"
                className="input mt-1 font-normal"
                aria-label="Powód odrzucenia"
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Możesz zostawić puste"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary">
                Odrzuć i poproś o {another}
              </button>
              {onRejectOnly && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onRejectOnly(reason.trim());
                    close();
                  }}
                >
                  Tylko odrzuć
                </button>
              )}
              <button type="button" className="btn" onClick={close}>
                Anuluj
              </button>
            </div>
          </form>
        )}
      </div>
      {!editing && !rejecting && (
        <div className="trio">
          <button type="button" className="btn-accept" disabled={cannotAccept} onClick={onAccept}>
            {problems ? "✓ Akceptuj mimo uwag" : "✓ Akceptuj"}
          </button>
          <button type="button" className="btn-edit" onClick={onEdit}>
            ✎ Popraw
          </button>
          <button type="button" className="btn-reject" onClick={() => setRejecting(true)}>
            ✗ Odrzuć
          </button>
        </div>
      )}
    </section>
  );
}
