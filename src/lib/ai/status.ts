"use client";

/**
 * Czy działa prawdziwe AI? Przeglądarka pyta o to serwer raz po otwarciu strony (i po zmianie
 * kodu dostępu). Odpowiedź decyduje, kto pisze propozycje: OpenAI przez /api/ai czy udawane AI.
 *
 * Gdy coś nie gra (brak klucza na serwerze, brak albo zły kod, brak sieci), aplikacja działa
 * dalej w trybie próbnym, a pasek nad stroną i Profil mówią dlaczego.
 */
import { useSyncExternalStore } from "react";
import { mockProvider } from "./mock";
import { AI_CODE_HEADER, AI_CODE_STORAGE_KEY, AI_ENDPOINT, type AiStatus } from "./protocol";
import type { AIProvider } from "./provider";
import { createRemoteProvider } from "./remote";
import { createLocalStore } from "../store";

/**
 * - checking: pytamy serwer,
 * - real: prawdziwe AI,
 * - needs-code: serwer ma AI, ale ta przeglądarka nie ma dobrego kodu dostępu,
 * - mock: na serwerze nie ma jeszcze AI (brak klucza albo kodu w ustawieniach),
 * - offline: nie udało się zapytać serwera.
 */
export type AiMode = "checking" | "real" | "needs-code" | "mock" | "offline";

export interface AiState {
  mode: AiMode;
  status: AiStatus | null;
}

const SERVER_STATE: AiState = { mode: "checking", status: null };

let state: AiState = SERVER_STATE;
let pending: Promise<void> | null = null;
let checked = false;
const listeners = new Set<() => void>();

function setState(next: AiState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Kod dostępu w tej przeglądarce. Nie trafia do kopii zapasowej (lib/backup.ts zapisuje tylko swoje klucze). */
export const aiCodeStore = createLocalStore<string>(AI_CODE_STORAGE_KEY, "", (raw) => (typeof raw === "string" ? raw : ""));

export const getAiCode = () => aiCodeStore.get();

function modeOf(s: AiStatus): AiMode {
  if (!s.ready) return "mock";
  return s.codeOk ? "real" : "needs-code";
}

/** Pyta serwer o stan AI. Równoległe wywołania czekają na to samo zapytanie. */
export function refreshAiStatus(): Promise<void> {
  if (pending) return pending;
  checked = true;
  setState({ ...state, mode: "checking" });
  pending = (async () => {
    try {
      const res = await fetch(AI_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", [AI_CODE_HEADER]: getAiCode() },
        body: JSON.stringify({ op: "status" }),
      });
      const body = (await res.json()) as { ok?: boolean; result?: AiStatus };
      if (!body.ok || !body.result) throw new Error("status");
      setState({ mode: modeOf(body.result), status: body.result });
    } catch {
      setState({ mode: "offline", status: null });
    } finally {
      pending = null;
    }
  })();
  return pending;
}

/** Zapisuje kod dostępu w tej przeglądarce (nie trafia do kopii zapasowej) i sprawdza go na serwerze. */
export function setAiCode(code: string): Promise<void> {
  aiCodeStore.set(code.trim());
  // Zapytanie w toku niesie stary kod: czekamy na nie i pytamy jeszcze raz.
  return (pending ?? Promise.resolve()).then(refreshAiStatus);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!checked) void refreshAiStatus();
  return () => listeners.delete(listener);
}

/** Stan prawdziwego AI do pokazania w interfejsie (pasek, Profil, strona główna). */
export function useAiState(): AiState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );
}

let remote: { model: string; provider: AIProvider } | null = null;

function providerFor(s: AiState): AIProvider {
  if (s.mode !== "real" || !s.status) return mockProvider;
  if (remote?.model !== s.status.model) {
    remote = {
      model: s.status.model,
      provider: createRemoteProvider({ model: s.status.model, code: getAiCode, onAccessProblem: () => void refreshAiStatus() }),
    };
  }
  return remote.provider;
}

/** Dostawca na tę chwilę. Zanim serwer odpowie, czekamy na odpowiedź, żeby nie pokazać szablonów zamiast AI. */
async function resolveProvider(): Promise<AIProvider> {
  if (!checked || state.mode === "offline") await refreshAiStatus();
  else if (pending) await pending;
  return providerFor(state);
}

/**
 * Dostawca, który sam wybiera: prawdziwe AI, gdy serwer je ma i kod się zgadza, inaczej udawane.
 * Wybór zapada przy każdej prośbie, więc wpisanie kodu w Profilu działa bez przeładowania strony.
 */
export const autoProvider: AIProvider = {
  get name() {
    return providerFor(state).name;
  },
  get mode() {
    return providerFor(state).mode;
  },
  proposeTasks: async (input) => (await resolveProvider()).proposeTasks(input),
  proposeOutline: async (input) => (await resolveProvider()).proposeOutline(input),
  proposeSlide: async (input) => (await resolveProvider()).proposeSlide(input),
  proposeStoryboard: async (input) => (await resolveProvider()).proposeStoryboard(input),
  proposeScene: async (input) => (await resolveProvider()).proposeScene(input),
};
