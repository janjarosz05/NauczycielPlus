/**
 * Operacje na klasówce. Każda to czysta funkcja: dostaje klasówkę i zwraca nową.
 * Dzięki temu łatwo je testować i nie da się "po cichu" zmienić stanu.
 *
 * Zwróć uwagę: każda zmiana decyzji to reakcja na kliknięcie nauczyciela.
 * Kod AI nie woła żadnej z tych funkcji.
 */
import type { Exam, Proposal, TaskDraft } from "../types";

export type Item = Proposal<TaskDraft>;

/** Zadanie jest w klasówce, gdy nauczyciel je zaakceptował, poprawił albo sam napisał. */
export const isKept = (p: Item) => p.decision === "accepted" || p.decision === "edited";
export const isOwn = (p: Item) => p.source === "teacher";

export const keptItems = (e: Exam) => e.items.filter(isKept);
export const pendingItems = (e: Exam) => e.items.filter((p) => p.decision === "pending");
export const rejectedItems = (e: Exam) => e.items.filter((p) => p.decision === "rejected");

export function summary(e: Exam) {
  const kept = keptItems(e);
  return {
    kept: kept.length,
    points: kept.reduce((sum, p) => sum + p.draft.points, 0),
    pending: pendingItems(e).length,
    rejected: rejectedItems(e).length,
  };
}

const patch = (e: Exam, id: string, fn: (p: Item) => Item): Exam => ({
  ...e,
  items: e.items.map((p) => (p.id === id ? fn(p) : p)),
});

const sameDraft = (a: TaskDraft, b: TaskDraft) => JSON.stringify(a) === JSON.stringify(b);

export const newProposal = (id: string, draft: TaskDraft): Item => ({
  id,
  draft,
  original: draft,
  decision: "pending",
  source: "ai",
});

export const newOwnTask = (id: string, draft: TaskDraft): Item => ({
  id,
  draft,
  original: draft,
  decision: "accepted",
  source: "teacher",
});

export const accept = (e: Exam, id: string) => patch(e, id, (p) => ({ ...p, decision: "accepted" }));

/** Zapis poprawionej wersji. Propozycja AI staje się "poprawiona", chyba że nic się nie zmieniło. */
export const saveEdit = (e: Exam, id: string, draft: TaskDraft) =>
  patch(e, id, (p) => {
    if (isOwn(p)) return { ...p, draft, original: draft };
    return { ...p, draft, decision: sameDraft(draft, p.original) ? "accepted" : "edited" };
  });

/** Powrót do wersji zaproponowanej przez AI (zadanie zostaje w klasówce). */
export const revertToAi = (e: Exam, id: string) =>
  patch(e, id, (p) => ({ ...p, draft: p.original, decision: "accepted" }));

export const reject = (e: Exam, id: string, reason?: string) =>
  patch(e, id, (p) => ({ ...p, decision: "rejected", rejectionReason: reason || undefined }));

/** Odrzucona propozycja wraca do skrzynki propozycji. */
export const restore = (e: Exam, id: string) =>
  patch(e, id, (p) => ({ ...p, decision: "pending", rejectionReason: undefined }));

/**
 * Wyjęcie zadania z klasówki. Propozycja AI wraca do skrzynki (z poprawkami nauczyciela),
 * a własne zadanie nauczyciela znika.
 */
export function takeOut(e: Exam, id: string): Exam {
  const item = e.items.find((p) => p.id === id);
  if (!item) return e;
  if (isOwn(item)) return { ...e, items: e.items.filter((p) => p.id !== id) };
  return patch(e, id, (p) => ({ ...p, decision: "pending" }));
}

/** Przesuwa zadanie w klasówce o jedno miejsce (pomija propozycje, które nie są w klasówce). */
export function move(e: Exam, id: string, direction: -1 | 1): Exam {
  const keptIndexes = e.items.flatMap((p, i) => (isKept(p) ? [i] : []));
  const pos = keptIndexes.findIndex((i) => e.items[i].id === id);
  const target = pos + direction;
  if (pos < 0 || target < 0 || target >= keptIndexes.length) return e;
  const items = [...e.items];
  const a = keptIndexes[pos];
  const b = keptIndexes[target];
  [items[a], items[b]] = [items[b], items[a]];
  return { ...e, items };
}

/** Wstawia nowe elementy zaraz za wskazanym (np. zamiennik za odrzuconą propozycją). */
export function insertAfter(e: Exam, id: string, added: Item[]): Exam {
  const i = e.items.findIndex((p) => p.id === id);
  if (i < 0) return { ...e, items: [...e.items, ...added] };
  return { ...e, items: [...e.items.slice(0, i + 1), ...added, ...e.items.slice(i + 1)] };
}

export const append = (e: Exam, added: Item[]): Exam => ({ ...e, items: [...e.items, ...added] });
