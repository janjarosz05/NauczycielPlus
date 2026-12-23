"use client";

import { useState } from "react";

export type Desk = ReturnType<typeof useDesk>;

/**
 * Co jest otwarte na biurku: jedna propozycja AI (domyślnie pierwsza, która czeka) i najwyżej jedno zadanie
 * z kartki. Panel i kartka pokazują to samo, więc stan jest wspólny.
 */
export function useDesk(pendingIds: string[]) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [task, setTask] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  /** Zadanie zaakceptowane przed chwilą. */
  const [fresh, setFresh] = useState<string | null>(null);
  /** Zadanie zdjęte z kartki przed chwilą: panel proponuje „Cofnij”. */
  const [taken, setTaken] = useState<string | null>(null);
  const proposal = chosen && pendingIds.includes(chosen) ? chosen : (pendingIds[0] ?? null);

  return {
    proposal,
    task,
    editing,
    adding,
    fresh,
    taken,
    setAdding,
    takeOut(id: string) {
      setTaken(id);
      setTask(null);
      setEditing(false);
    },
    openProposal(id: string) {
      setChosen(id);
      setTask(null);
    },
    toggleTask(id: string) {
      setTask((t) => (t === id ? null : id));
      setEditing(false);
    },
    select(id: string) {
      setTask(id);
      setEditing(false);
    },
    /** Otwiera formularz zadania; null zamyka formularz, a zadanie zostaje otwarte. */
    edit(id: string | null) {
      if (id) setTask(id);
      setEditing(id !== null);
    },
    /** Decyzja zapadła: następna propozycja się otwiera, a zaakceptowane zadanie kładzie się na kartkę. */
    settle(next: string | null, accepted: string | null) {
      setChosen(next);
      setFresh(accepted);
      setTaken(null);
      setTask(null);
      setEditing(false);
    },
  };
}
