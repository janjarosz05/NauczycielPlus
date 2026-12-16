/**
 * Umowa między przeglądarką a trasą /api/ai: jakie prośby przyjmuje serwer i co oddaje.
 *
 * Klucz OpenAI zna tylko serwer (zmienna OPENAI_API_KEY na Vercelu). Przeglądarka wysyła
 * prośbę i kod dostępu, a serwer odsyła gotową propozycję albo błąd z komunikatem po polsku.
 */
import type { AIErrorKind } from "./errors";
import type { ProposeOutlineInput, ProposeSceneInput, ProposeSlideInput, ProposeStoryboardInput, ProposeTasksInput } from "./provider";
import type { OutlineDraft, SceneDraft, SlideDraft, StoryboardDraft, TaskDraft, TeacherProfile } from "../types";

export const AI_ENDPOINT = "/api/ai";

/** Nagłówek z kodem dostępu, który nauczyciel wpisuje w Profilu. */
export const AI_CODE_HEADER = "x-np-code";

/** Kod dostępu w pamięci przeglądarki. Nie trafia do kopii zapasowej profilu. */
export const AI_CODE_STORAGE_KEY = "np.aiCode";

/**
 * Z profilu do serwera idzie tylko to, czego AI potrzebuje do propozycji.
 * Imię nauczyciela, skala ocen i motywy zostają w przeglądarce.
 */
export type AiProfile = Pick<TeacherProfile, "subject" | "level" | "style" | "taskTypes" | "notes">;

export const toAiProfile = (p: AiProfile): AiProfile => ({
  subject: p.subject,
  level: p.level,
  style: p.style,
  taskTypes: p.taskTypes,
  notes: p.notes,
});

/**
 * Profil do prośby o konkretny materiał: przedmiot i klasa wpisane przy klasówce, prezentacji albo
 * filmiku mają pierwszeństwo przed profilem. Nauczyciel kilku przedmiotów nie musi przed każdym
 * materiałem zmieniać profilu. Puste pole materiału zostawia wartość z profilu.
 */
export function profileForMaterial<P extends Pick<TeacherProfile, "subject" | "level">>(
  profile: P,
  material: { subject?: string; level?: string },
): P {
  const subject = material.subject?.trim();
  const level = material.level?.trim();
  return { ...profile, subject: subject || profile.subject, level: level || profile.level };
}

type WithAiProfile<T> = Omit<T, "profile"> & { profile: AiProfile };

export interface AiInputs {
  tasks: WithAiProfile<ProposeTasksInput>;
  outline: WithAiProfile<ProposeOutlineInput>;
  slide: WithAiProfile<ProposeSlideInput>;
  storyboard: WithAiProfile<ProposeStoryboardInput>;
  scene: WithAiProfile<ProposeSceneInput>;
}

export interface AiResults {
  tasks: TaskDraft[];
  outline: OutlineDraft[];
  slide: SlideDraft;
  storyboard: StoryboardDraft[];
  scene: SceneDraft;
}

export type AiOp = keyof AiInputs;
export const AI_OPS: readonly AiOp[] = ["tasks", "outline", "slide", "storyboard", "scene"];

/** Stan prawdziwego AI na serwerze. Bez sekretów: tylko to, czego potrzebuje interfejs. */
export interface AiStatus {
  /** Serwer ma klucz OpenAI i kod dostępu, więc może pracować. */
  ready: boolean;
  /** Ten kod dostępu (z nagłówka) jest dobry. */
  codeOk: boolean;
  /** Nazwa modelu, np. gpt-6-luna. */
  model: string;
  /** Co jeszcze trzeba ustawić na serwerze, po polsku. Pusty, gdy wszystko gotowe. */
  missing: string[];
}

export type AiResponse<R> = { ok: true; result: R } | { ok: false; kind: AIErrorKind; message: string };
