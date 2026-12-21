/**
 * Operacje na prezentacji. Każda to czysta funkcja: dostaje prezentację i zwraca nową.
 *
 * Przebieg: AI proponuje konspekt -> nauczyciel go układa i zatwierdza ->
 * AI proponuje treść slajdów -> nauczyciel decyduje o każdym slajdzie.
 * Kod AI nie woła żadnej z tych funkcji.
 */
import type { OutlineDraft, OutlineItem, Presentation, SlideDraft, SlideProposal } from "../types";
import { closeSlide, openSlide } from "./parts";

export const isKeptSlide = (s: SlideProposal) => s.decision === "accepted" || s.decision === "edited";

/**
 * Czy slajd mówi i wygląda tak samo. Porównujemy to, co by się zapisało po otwarciu w edytorze, więc inny odstęp
 * przy kresce albo brak układu zamiast „punkty” to nie zmiana. Uzasadnienia AI nauczyciel nie zmienia.
 */
export const sameDraft = (a: SlideDraft, b: SlideDraft) => {
  const key = (d: SlideDraft) => {
    const s = closeSlide(openSlide(d), d);
    return JSON.stringify([s.title, s.bullets, s.layout ?? "punkty", s.notes, s.looks ?? {}, s.extras ?? []]);
  };
  return a === b || key(a) === key(b);
};

// ---------- Konspekt ----------

/** Konspekt od AI zastępuje dotychczasowy (tylko na etapie konspektu). */
export function setOutlineFromAi(p: Presentation, drafts: OutlineDraft[], ids: string[]): Presentation {
  if (p.stage !== "outline") return p;
  const outline: OutlineItem[] = drafts.map((d, i) => ({ ...d, id: ids[i], source: "ai", aiTitle: d.title }));
  const keep = new Set(outline.map((o) => o.id));
  return { ...p, outline, slides: p.slides.filter((s) => keep.has(s.outlineId)) };
}

export function addOutlineItem(p: Presentation, id: string, draft: OutlineDraft = { title: "", goal: "" }): Presentation {
  return { ...p, outline: [...p.outline, { ...draft, id, source: "teacher" }] };
}

export function updateOutlineItem(p: Presentation, id: string, patch: Partial<OutlineDraft>): Presentation {
  return { ...p, outline: p.outline.map((o) => (o.id === id ? { ...o, ...patch } : o)) };
}

/** Usuwa punkt konspektu razem z jego slajdami. */
export function removeOutlineItem(p: Presentation, id: string): Presentation {
  return {
    ...p,
    outline: p.outline.filter((o) => o.id !== id),
    slides: p.slides.filter((s) => s.outlineId !== id),
  };
}

export function moveOutlineItem(p: Presentation, id: string, direction: -1 | 1): Presentation {
  const i = p.outline.findIndex((o) => o.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= p.outline.length) return p;
  const outline = [...p.outline];
  [outline[i], outline[j]] = [outline[j], outline[i]];
  return { ...p, outline };
}

/** Czy punkt konspektu zmienił nauczyciel (albo to jego własny punkt). */
export const outlineOrigin = (o: OutlineItem): "ai" | "edited" | "teacher" =>
  o.source === "teacher" ? "teacher" : o.title !== o.aiTitle ? "edited" : "ai";

export const canApprove = (p: Presentation) => p.outline.length > 0 && p.outline.every((o) => o.title.trim());

/** Decyzja nauczyciela: konspekt jest gotowy, AI może pisać slajdy. */
export const approveOutline = (p: Presentation): Presentation => (canApprove(p) ? { ...p, stage: "slides" } : p);

/** Powrót do konspektu. Slajdy zostają przypisane do swoich punktów. */
export const reopenOutline = (p: Presentation): Presentation => ({ ...p, stage: "outline" });

// ---------- Slajdy ----------

/** Aktualny slajd dla punktu konspektu: najnowsza propozycja, która nie została odrzucona. */
export function currentSlide(p: Presentation, outlineId: string): SlideProposal | undefined {
  for (let i = p.slides.length - 1; i >= 0; i--) {
    const s = p.slides[i];
    if (s.outlineId === outlineId && s.decision !== "rejected") return s;
  }
  return undefined;
}

/** Punkty konspektu, które nie mają jeszcze slajdu (np. nowe albo po odrzuceniu). */
export const missingSlides = (p: Presentation) => p.outline.filter((o) => !currentSlide(p, o.id));

export const rejectedSlides = (p: Presentation, outlineId: string) =>
  p.slides.filter((s) => s.outlineId === outlineId && s.decision === "rejected");

export function newSlideProposal(id: string, outlineId: string, draft: SlideDraft): SlideProposal {
  return { id, outlineId, draft, original: draft, decision: "pending", source: "ai" };
}

/** Dodaje propozycję slajdu, o ile jej punkt konspektu nadal istnieje i nie ma już aktualnego slajdu. */
export function addSlide(p: Presentation, slide: SlideProposal): Presentation {
  if (!p.outline.some((o) => o.id === slide.outlineId) || currentSlide(p, slide.outlineId)) return p;
  return { ...p, slides: [...p.slides, slide] };
}

const patchSlide = (p: Presentation, id: string, fn: (s: SlideProposal) => SlideProposal): Presentation => ({
  ...p,
  slides: p.slides.map((s) => (s.id === id ? fn(s) : s)),
});

/** Slajd z decyzją „tak”. Mówi wprost, czy to wersja AI, czy poprawiona przez nauczyciela. */
const keep = (s: SlideProposal, draft: SlideDraft): SlideProposal => ({ ...s, draft, decision: sameDraft(draft, s.original) ? "accepted" : "edited" });

export const acceptSlide = (p: Presentation, id: string) => patchSlide(p, id, (s) => keep(s, s.draft));

/** Zapis razem z decyzją: nauczyciel przyjmuje slajd w tej postaci. */
export const saveSlideEdit = (p: Presentation, id: string, draft: SlideDraft) => patchSlide(p, id, (s) => keep(s, draft));

/** Zapis w trakcie edycji. Sam nie jest decyzją: slajd, który na nią czeka, czeka dalej. */
export const updateSlideDraft = (p: Presentation, id: string, draft: SlideDraft) =>
  patchSlide(p, id, (s) => (isKeptSlide(s) ? keep(s, draft) : { ...s, draft }));

export const revertSlideToAi = (p: Presentation, id: string) =>
  patchSlide(p, id, (s) => ({ ...s, draft: s.original, decision: "accepted" }));

export const rejectSlide = (p: Presentation, id: string, reason?: string) =>
  patchSlide(p, id, (s) => ({ ...s, decision: "rejected", rejectionReason: reason || undefined }));

/** Cofnięcie decyzji: slajd wraca do "czeka na decyzję" (z poprawkami nauczyciela). */
export const undoSlideDecision = (p: Presentation, id: string) =>
  patchSlide(p, id, (s) => ({ ...s, decision: "pending" }));

/** Prezentacja do eksportu: zaakceptowane slajdy w kolejności konspektu. */
export function deck(p: Presentation): { item: OutlineItem; slide: SlideProposal }[] {
  return p.outline.flatMap((item) => {
    const slide = currentSlide(p, item.id);
    return slide && isKeptSlide(slide) ? [{ item, slide }] : [];
  });
}

export function summary(p: Presentation) {
  const current = p.outline.map((o) => currentSlide(p, o.id));
  return {
    outline: p.outline.length,
    kept: current.filter((s) => s && isKeptSlide(s)).length,
    pending: current.filter((s) => s?.decision === "pending").length,
    missing: current.filter((s) => !s).length,
  };
}
