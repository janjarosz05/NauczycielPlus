/**
 * Odczyt prośby z przeglądarki. Trasa /api/ai jest publiczna, więc nie ufamy kształtowi danych:
 * każde pole sprawdzamy i przycinamy, zanim trafi do polecenia dla AI (i do rachunku za tokeny).
 */
import { SCENE_KINDS, type SceneKind } from "../../animation/scene";
import { MATERIAL_MAX } from "../../exams/material";
import { isSlideLayout } from "../../presentations/layouts";
import { STYLE_LABELS, TASK_TYPE_LABELS, type Style, type TaskType } from "../../types";
import type { OutlineDraft, SceneDraft, SlideDraft, StoryboardDraft, TaskDraft } from "../../types";
import type { RejectionFeedback } from "../provider";
import { AI_OPS, type AiInputs, type AiOp, type AiProfile } from "../protocol";

/** Prośba w złym kształcie: to błąd aplikacji (albo ktoś obcy), nie nauczyciela. */
export class BadInput extends Error {}

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max).trim() : "");
const int = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.min(hi, Math.max(lo, n));
};
const bool = (v: unknown) => v === true;

/** Najwyżej `max` elementów: z początku (`first`) albo najnowszych z końca (`last`). */
function list<T>(v: unknown, max: number, read: (x: unknown) => T | null, keep: "first" | "last" = "first"): T[] {
  if (!Array.isArray(v)) return [];
  const part = keep === "first" ? v.slice(0, max) : v.slice(-max);
  return part.map(read).filter((x): x is T => x !== null);
}

const TASK_TYPES = Object.keys(TASK_TYPE_LABELS) as TaskType[];
const SCENE_KIND_IDS = Object.keys(SCENE_KINDS) as SceneKind[];
const isTaskType = (v: unknown): v is TaskType => TASK_TYPES.includes(v as TaskType);
const isSceneKind = (v: unknown): v is SceneKind => SCENE_KIND_IDS.includes(v as SceneKind);
const isStyle = (v: unknown): v is Style => typeof v === "string" && v in STYLE_LABELS;

export const isAiOp = (v: unknown): v is AiOp => AI_OPS.includes(v as AiOp);

function readProfile(v: unknown): AiProfile {
  const p = obj(v);
  return {
    subject: str(p.subject, 100),
    level: str(p.level, 100),
    style: isStyle(p.style) ? p.style : "przystepny",
    taskTypes: list(p.taskTypes, TASK_TYPES.length, (t) => (isTaskType(t) ? t : null)),
    notes: str(p.notes, 1000),
  };
}

function readTask(v: unknown): TaskDraft | null {
  const t = obj(v);
  const content = str(t.content, 1500);
  if (!content) return null;
  const options = list(t.options, 8, (o) => str(o, 300) || null);
  return {
    type: isTaskType(t.type) ? t.type : "otwarte",
    content,
    ...(options.length ? { options } : {}),
    answer: str(t.answer, 1000),
    points: int(t.points, 0, 100, 1),
    rationale: "",
  };
}

const readOutlineItem = (v: unknown): OutlineDraft | null => {
  const o = obj(v);
  const title = str(o.title, 200);
  return title ? { title, goal: str(o.goal, 500) } : null;
};

function readSlide(v: unknown): SlideDraft | null {
  const s = obj(v);
  const bullets = list(s.bullets, 10, (b) => str(b, 300) || null);
  const title = str(s.title, 200);
  if (!title && !bullets.length) return null;
  const layout = isSlideLayout(s.layout) ? { layout: s.layout } : {};
  return { title, bullets, ...layout, notes: str(s.notes, 1500), rationale: "" };
}

const readStoryItem = (v: unknown): StoryboardDraft | null => {
  const o = obj(v);
  const title = str(o.title, 200);
  return title && isSceneKind(o.kind) ? { kind: o.kind, title, goal: str(o.goal, 500) } : null;
};

const readScene = (v: unknown): SceneDraft | null => {
  const code = str(obj(v).code, 4000);
  return code ? { code, rationale: "" } : null;
};

function rejections<T>(v: unknown, max: number, readDraft: (x: unknown) => T | null, reasonMax = 500): RejectionFeedback<T>[] {
  return list(
    v,
    max,
    (x) => {
      const r = obj(x);
      const draft = readDraft(r.draft);
      if (!draft) return null;
      const reason = str(r.reason, reasonMax);
      return { draft, ...(reason ? { reason } : {}), ...(bool(r.auto) ? { auto: true } : {}) };
    },
    "last",
  );
}

/** Dane prośby `op` w bezpiecznym kształcie. Rzuca BadInput, gdy nie da się ich użyć. */
export function readInput<K extends AiOp>(op: K, raw: unknown): AiInputs[K] {
  if (!raw || typeof raw !== "object") throw new BadInput("Brak danych prośby.");
  const v = raw as Obj;
  const topic = str(v.topic, 300);
  const profile = readProfile(v.profile);
  const context = str(v.context, 3000);
  switch (op) {
    case "tasks": {
      const types = list(v.types, TASK_TYPES.length, (t) => (isTaskType(t) ? t : null));
      return {
        topic,
        count: int(v.count, 1, 20, 5),
        types: types.length ? types : ["otwarte"],
        profile,
        rejected: rejections(v.rejected, 10, readTask),
        existing: list(v.existing, 40, readTask),
        material: str(v.material, MATERIAL_MAX),
        focus: list(v.focus, 12, (x) => str(x, 1500) || null),
      } satisfies AiInputs["tasks"] as AiInputs[K];
    }
    case "outline":
      return { topic, count: int(v.count, 1, 20, 6), profile, context } satisfies AiInputs["outline"] as AiInputs[K];
    case "slide": {
      const item = readOutlineItem(v.item);
      if (!item) throw new BadInput("Brak punktu konspektu.");
      return {
        topic,
        item,
        outline: list(v.outline, 30, readOutlineItem),
        index: int(v.index, 0, 29, 0),
        profile,
        context,
        rejected: rejections(v.rejected, 10, readSlide),
      } satisfies AiInputs["slide"] as AiInputs[K];
    }
    case "storyboard":
      return { topic, count: int(v.count, 2, 12, 6), profile, context } satisfies AiInputs["storyboard"] as AiInputs[K];
    case "scene": {
      const item = readStoryItem(v.item);
      if (!item) throw new BadInput("Brak punktu scenariusza.");
      return {
        topic,
        item,
        storyboard: list(v.storyboard, 20, readStoryItem),
        index: int(v.index, 0, 19, 0),
        profile,
        context,
        rejected: rejections(v.rejected, 6, readScene, 3000),
      } satisfies AiInputs["scene"] as AiInputs[K];
    }
  }
  throw new BadInput("Nieznana prośba.");
}
