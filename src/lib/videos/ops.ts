/**
 * Operacje na filmiku. Każda to czysta funkcja: dostaje filmik i zwraca nowy.
 *
 * Przebieg: AI proponuje scenariusz -> nauczyciel go układa i zatwierdza ->
 * AI proponuje kod każdej sceny -> nauczyciel ogląda scenę i decyduje.
 * Kod AI nie woła żadnej z tych funkcji. Scena z błędnym kodem nie może trafić do filmiku.
 */
import { parseScene } from "../animation/code";
import type { SceneSpec } from "../animation/scene";
import type { AutoFixReport, SceneDraft, SceneProposal, StoryboardDraft, StoryboardItem, Video } from "../types";

export const isKeptScene = (s: SceneProposal) => s.decision === "accepted" || s.decision === "edited";

/** Czy kod sceny jest poprawny (da się go narysować). */
export const isValidCode = (code: string) => parseScene(code).ok;

const sameDraft = (a: SceneDraft, b: SceneDraft) => a.code.trim() === b.code.trim();

// ---------- Scenariusz ----------

/** Scenariusz od AI zastępuje dotychczasowy (tylko na etapie scenariusza). */
export function setStoryboardFromAi(v: Video, drafts: StoryboardDraft[], ids: string[]): Video {
  if (v.stage !== "storyboard") return v;
  const storyboard: StoryboardItem[] = drafts.map((d, i) => ({
    ...d,
    id: ids[i],
    source: "ai",
    aiTitle: d.title,
    aiKind: d.kind,
  }));
  const keep = new Set(storyboard.map((o) => o.id));
  return { ...v, storyboard, scenes: v.scenes.filter((s) => keep.has(s.itemId)) };
}

export function addStoryboardItem(
  v: Video,
  id: string,
  draft: StoryboardDraft = { kind: "punkty", title: "", goal: "" },
): Video {
  return { ...v, storyboard: [...v.storyboard, { ...draft, id, source: "teacher" }] };
}

export function updateStoryboardItem(v: Video, id: string, patch: Partial<StoryboardDraft>): Video {
  return { ...v, storyboard: v.storyboard.map((o) => (o.id === id ? { ...o, ...patch } : o)) };
}

/** Usuwa scenę ze scenariusza razem z jej propozycjami. */
export function removeStoryboardItem(v: Video, id: string): Video {
  return {
    ...v,
    storyboard: v.storyboard.filter((o) => o.id !== id),
    scenes: v.scenes.filter((s) => s.itemId !== id),
  };
}

export function moveStoryboardItem(v: Video, id: string, direction: -1 | 1): Video {
  const i = v.storyboard.findIndex((o) => o.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= v.storyboard.length) return v;
  const storyboard = [...v.storyboard];
  [storyboard[i], storyboard[j]] = [storyboard[j], storyboard[i]];
  return { ...v, storyboard };
}

/** Czy punkt scenariusza zmienił nauczyciel (albo to jego własna scena). */
export const itemOrigin = (o: StoryboardItem): "ai" | "edited" | "teacher" =>
  o.source === "teacher" ? "teacher" : o.title !== o.aiTitle || o.kind !== o.aiKind ? "edited" : "ai";

export const canApprove = (v: Video) => v.storyboard.length > 0 && v.storyboard.every((o) => o.title.trim());

/** Decyzja nauczyciela: scenariusz jest gotowy, AI może pisać sceny. */
export const approveStoryboard = (v: Video): Video => (canApprove(v) ? { ...v, stage: "scenes" } : v);

/** Powrót do scenariusza. Sceny zostają przypisane do swoich punktów. */
export const reopenStoryboard = (v: Video): Video => ({ ...v, stage: "storyboard" });

// ---------- Sceny ----------

/** Aktualna scena dla punktu scenariusza: najnowsza propozycja, która nie została odrzucona. */
export function currentScene(v: Video, itemId: string): SceneProposal | undefined {
  for (let i = v.scenes.length - 1; i >= 0; i--) {
    const s = v.scenes[i];
    if (s.itemId === itemId && s.decision !== "rejected") return s;
  }
  return undefined;
}

/** Punkty scenariusza, które nie mają jeszcze sceny (np. nowe albo po odrzuceniu). */
export const missingScenes = (v: Video) => v.storyboard.filter((o) => !currentScene(v, o.id));

export const rejectedScenes = (v: Video, itemId: string) =>
  v.scenes.filter((s) => s.itemId === itemId && s.decision === "rejected");

/** Kopia pól punktu scenariusza, które wpływają na scenę (rodzaj, tytuł, cel). */
const itemDraft = (o: StoryboardDraft): StoryboardDraft => ({ kind: o.kind, title: o.title, goal: o.goal });

/**
 * Nowa propozycja sceny. `forItem` to punkt scenariusza, dla którego AI ją pisze.
 * `autoFix` to raport pętli poprawek: zapisujemy go tylko wtedy, gdy kontrola miała uwagi
 * do pierwszej wersji, żeby nauczyciel wiedział, że AI poprawiało (albo że nie dało rady).
 */
export function newSceneProposal(
  id: string,
  itemId: string,
  draft: SceneDraft,
  forItem?: StoryboardDraft,
  autoFix?: AutoFixReport,
): SceneProposal {
  const scene: SceneProposal = { id, itemId, draft, original: draft, decision: "pending", source: "ai" };
  if (forItem) scene.forItem = itemDraft(forItem);
  if (autoFix && autoFix.sent.length > 0) scene.autoFix = autoFix;
  return scene;
}

/** Czy scena powstała do innej wersji punktu scenariusza (zmienił się rodzaj, tytuł albo cel). */
export function isStale(scene: SceneProposal, item: StoryboardDraft): boolean {
  const old = scene.forItem;
  if (!old) return false;
  return old.kind !== item.kind || old.title.trim() !== item.title.trim() || old.goal.trim() !== item.goal.trim();
}

/** Nauczyciel zostawia scenę mimo zmian: zapisuje obecny punkt scenariusza. Decyzja się nie zmienia. */
export function keepSceneForItem(v: Video, sceneId: string): Video {
  return patchScene(v, sceneId, (s) => {
    const item = v.storyboard.find((o) => o.id === s.itemId);
    return item ? { ...s, forItem: itemDraft(item) } : s;
  });
}

/** Dodaje propozycję sceny, o ile jej punkt scenariusza nadal istnieje i nie ma już aktualnej sceny. */
export function addScene(v: Video, scene: SceneProposal): Video {
  if (!v.storyboard.some((o) => o.id === scene.itemId) || currentScene(v, scene.itemId)) return v;
  return { ...v, scenes: [...v.scenes, scene] };
}

const patchScene = (v: Video, id: string, fn: (s: SceneProposal) => SceneProposal): Video => ({
  ...v,
  scenes: v.scenes.map((s) => (s.id === id ? fn(s) : s)),
});

/** Akceptacja. Scena z błędnym kodem zostaje bez zmian: nie da się jej pokazać w filmiku. */
export const acceptScene = (v: Video, id: string) =>
  patchScene(v, id, (s) => (isValidCode(s.draft.code) ? { ...s, decision: sameDraft(s.draft, s.original) ? "accepted" : "edited" } : s));

/** Zapis poprawek nauczyciela. Kod z błędami nie zostaje zapisany. */
export const saveSceneEdit = (v: Video, id: string, draft: SceneDraft) =>
  patchScene(v, id, (s) =>
    isValidCode(draft.code) ? { ...s, draft, decision: sameDraft(draft, s.original) ? "accepted" : "edited" } : s,
  );

export const revertSceneToAi = (v: Video, id: string) =>
  patchScene(v, id, (s) => (isValidCode(s.original.code) ? { ...s, draft: s.original, decision: "accepted" } : s));

export const rejectScene = (v: Video, id: string, reason?: string) =>
  patchScene(v, id, (s) => ({ ...s, decision: "rejected", rejectionReason: reason || undefined }));

/** Cofnięcie decyzji: scena wraca do "czeka na decyzję" (z poprawkami nauczyciela). */
export const undoSceneDecision = (v: Video, id: string) => patchScene(v, id, (s) => ({ ...s, decision: "pending" }));

/** Filmik do obejrzenia i zapisu: zaakceptowane sceny w kolejności scenariusza. */
export function film(v: Video): { item: StoryboardItem; scene: SceneProposal; spec: SceneSpec }[] {
  return v.storyboard.flatMap((item) => {
    const scene = currentScene(v, item.id);
    if (!scene || !isKeptScene(scene)) return [];
    const parsed = parseScene(scene.draft.code);
    return parsed.ok ? [{ item, scene, spec: parsed.scene }] : [];
  });
}

export function summary(v: Video) {
  const pairs = v.storyboard.map((item) => ({ item, scene: currentScene(v, item.id) }));
  return {
    storyboard: v.storyboard.length,
    /** Zaakceptowane sceny z poprawnym kodem: dokładnie tyle trafia do filmiku (zob. film). */
    kept: pairs.filter((p) => p.scene && isKeptScene(p.scene) && isValidCode(p.scene.draft.code)).length,
    pending: pairs.filter((p) => p.scene?.decision === "pending").length,
    missing: pairs.filter((p) => !p.scene).length,
    /** Sceny powstałe do starszej wersji punktu scenariusza. */
    stale: pairs.filter((p) => p.scene && isStale(p.scene, p.item)).length,
    /** Sceny z kodem, którego nie da się odczytać. */
    invalid: pairs.filter((p) => p.scene && !isValidCode(p.scene.draft.code)).length,
    /** Długość filmiku z zaakceptowanych scen, w sekundach. */
    duration: film(v).reduce((sum, f) => sum + f.spec.duration, 0),
  };
}

/** Długość w zapisie 0:42. */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
