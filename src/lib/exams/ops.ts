/**
 * Operacje na klasówce. Każda to czysta funkcja: dostaje klasówkę i zwraca nową.
 * Dzięki temu łatwo je testować i nie da się "po cichu" zmienić stanu.
 *
 * Zwróć uwagę: każda zmiana decyzji to reakcja na kliknięcie nauczyciela.
 * Kod AI nie woła żadnej z tych funkcji.
 */
import type { Exam, ExamItem, TaskDraft, TaskVariant } from "../types";
import { makeVariant } from "./variant";

export type Item = ExamItem;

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

// ---------- Grupa B ----------

/** Wersję B robi logika (lib/exams/variant.ts). Punkty i typ zawsze zostają jak w grupie A. */
function logicVariant(p: Item, roll: number): TaskVariant {
  return { ...makeVariant(p.draft, p.id, roll), basedOn: p.draft, roll };
}

/** Wersja B wpisana przez nauczyciela, do której zadanie grupy A zmieniło się później. */
export const isVariantStale = (p: Item) => p.variantB?.how === "own" && !sameDraft(p.variantB.basedOn, p.draft);

/**
 * Pilnuje, żeby każde zadanie w klasówce miało aktualną wersję B. Wołane po każdej zmianie klasówki.
 * - Brak wersji: logika ją tworzy.
 * - Wersja logiki, a zadanie A się zmieniło: logika liczy ją od nowa (to wynik rachunku, nie decyzja).
 * - Wersja nauczyciela: zostaje, nawet gdy A się zmieniło. Interfejs pokazuje wtedy ostrzeżenie.
 * Punkty wersji B idą za grupą A, żeby obie grupy miały tę samą sumę.
 */
export function syncGroupB(e: Exam): Exam {
  if (!e.groupB) return e;
  let changed = false;
  const items = e.items.map((p) => {
    if (!isKept(p)) return p;
    const b = p.variantB;
    if (!b || (b.how !== "own" && !sameDraft(b.basedOn, p.draft))) {
      changed = true;
      return { ...p, variantB: logicVariant(p, b?.roll ?? 0) };
    }
    if (b.draft.points !== p.draft.points || b.draft.type !== p.draft.type) {
      changed = true;
      return { ...p, variantB: { ...b, draft: { ...b.draft, points: p.draft.points, type: p.draft.type } } };
    }
    return p;
  });
  return changed ? { ...e, items } : e;
}

/** Decyzja nauczyciela: klasówka ma dwie grupy. Logika od razu przygotowuje wersję B każdego zadania. */
export const createGroupB = (e: Exam): Exam => syncGroupB({ ...e, groupB: true });

/** Klasówka wraca do jednej grupy. Wersje B znikają, także te wpisane przez nauczyciela. */
export const removeGroupB = (e: Exam): Exam => ({
  ...e,
  groupB: false,
  items: e.items.map((p) => {
    if (!p.variantB) return p;
    const rest = { ...p };
    delete rest.variantB;
    return rest;
  }),
});

/** Inne losowanie wersji B: nowe liczby albo inna kolejność odpowiedzi. */
export const rerollVariant = (e: Exam, id: string) =>
  patch(e, id, (p) => {
    const current = p.variantB;
    if (!current) return p;
    // Dwa losowania mogą dać to samo, więc szukamy pierwszego, które naprawdę coś zmienia.
    for (let roll = current.roll + 1; roll <= current.roll + 20; roll++) {
      const next = logicVariant(p, roll);
      if (!sameDraft(next.draft, current.draft)) return { ...p, variantB: next };
    }
    return p;
  });

/** Nauczyciel wpisuje własną wersję B. Punkty i typ zostają jak w grupie A. */
export const saveVariantEdit = (e: Exam, id: string, draft: TaskDraft) =>
  patch(e, id, (p) => {
    const mine: TaskDraft = { ...draft, points: p.draft.points, type: p.draft.type };
    const logic = logicVariant(p, p.variantB?.roll ?? 0);
    // Zapis bez zmian względem wersji logiki nie robi z niej „wersji nauczyciela”.
    if (sameDraft(mine, logic.draft)) return { ...p, variantB: logic };
    return {
      ...p,
      variantB: { draft: mine, how: "own", note: "Twoja wersja dla grupy B.", basedOn: p.draft, roll: logic.roll },
    };
  });

/** Powrót od własnej wersji B do wersji policzonej przez logikę. */
export const resetVariant = (e: Exam, id: string) =>
  patch(e, id, (p) => ({ ...p, variantB: logicVariant(p, p.variantB?.roll ?? 0) }));

/** Nauczyciel zostawia swoją wersję B mimo zmiany zadania w grupie A. */
export const keepVariant = (e: Exam, id: string) =>
  patch(e, id, (p) => (p.variantB ? { ...p, variantB: { ...p.variantB, basedOn: p.draft } } : p));

/** Zadanie tak, jak trafia do arkusza danej grupy. */
export const draftFor = (p: Item, group: "A" | "B"): TaskDraft => (group === "B" && p.variantB ? p.variantB.draft : p.draft);

export function groupBSummary(e: Exam) {
  const out = { numbers: 0, options: 0, same: 0, own: 0, stale: 0 };
  for (const p of keptItems(e)) {
    if (!p.variantB) continue;
    out[p.variantB.how] += 1;
    if (isVariantStale(p)) out.stale += 1;
  }
  return out;
}
