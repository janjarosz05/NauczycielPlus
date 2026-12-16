"use client";

/**
 * Czy działa prawdziwe AI? Przeglądarka pyta o to serwer raz po otwarciu strony (i po zmianie
 * kodu dostępu). Odpowiedź decyduje, kto pisze propozycje: OpenAI przez /api/ai czy udawane AI.
 *
 * Gdy na serwerze nie ma AI (brak klucza albo kodu w ustawieniach), aplikacja działa w trybie próbnym
 * na szablonach. Gdy AI jest, a brakuje kodu w tej przeglądarce albo połączenia, prośba do AI kończy się
 * komunikatem, a pasek nad stroną i Profil mówią, co zrobić.
 */
import { useSyncExternalStore } from "react";
import { AIError, type AIErrorKind } from "./errors";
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
 * - offline: nie udało się zapytać serwera (brak sieci albo serwer odmówił, np. za dużo zapytań na minutę).
 */
export type AiMode = "checking" | "real" | "needs-code" | "mock" | "offline";

export interface AiState {
  mode: AiMode;
  status: AiStatus | null;
  /** Przy „offline”: co odpowiedział serwer, gdy odpowiedział, ale odmówił (np. limit zapytań). */
  error?: { kind: AIErrorKind; message: string };
}

const SERVER_STATE: AiState = { mode: "checking", status: null };

let state: AiState = SERVER_STATE;
let pending: Promise<void> | null = null;
let checked = false;
/** Kod, z którym serwer ostatnio odpowiedział o stanie AI. */
let checkedCode: string | null = null;
const listeners = new Set<() => void>();

function setState(next: AiState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Kod dostępu w tej przeglądarce. Nie trafia do kopii zapasowej (lib/backup.ts zapisuje tylko swoje klucze). */
export const aiCodeStore = createLocalStore<string>(AI_CODE_STORAGE_KEY, "", (raw) => (typeof raw === "string" ? raw : ""));

export const getAiCode = () => aiCodeStore.get();

/** Stan AI w tej chwili (np. zaraz po zapisaniu kodu, poza Reactem). */
export const getAiState = (): AiState => state;

/** Komunikat, gdy serwer ma AI, ale ta przeglądarka nie ma dobrego kodu. */
export const NEEDS_CODE_MESSAGE =
  "AI czeka na kod dostępu. Wpisz go w Profilu, w części „Prawdziwe AI”, a potem spróbuj jeszcze raz.";

/** Komunikat, gdy nie udało się zapytać serwera, czy AI działa. */
export const OFFLINE_MESSAGE =
  "Nie udało się połączyć ze stroną. Sprawdź internet i spróbuj jeszcze raz. Twoja praca jest zapisana.";

function modeOf(s: AiStatus): AiMode {
  if (!s.ready) return "mock";
  return s.codeOk ? "real" : "needs-code";
}

const known = (s: AiState) => s.mode === "real" || s.mode === "mock" || s.mode === "needs-code";

/**
 * Pyta serwer o stan AI. Równoległe wywołania czekają na to samo zapytanie.
 * Gdy serwer odmówi z powodu limitu zapytań, a kod się nie zmienił, zostaje poprzedni stan:
 * ustawienia serwera nie zmieniają się z minuty na minutę, a nauczyciel nie powinien czytać o braku internetu.
 */
export function refreshAiStatus(): Promise<void> {
  if (pending) return pending;
  checked = true;
  const before = state;
  setState({ ...state, mode: "checking" });
  pending = (async () => {
    const code = getAiCode();
    try {
      const res = await fetch(AI_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", [AI_CODE_HEADER]: code },
        body: JSON.stringify({ op: "status" }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: AiStatus;
        kind?: AIErrorKind;
        message?: string;
      };
      if (body.ok && body.result) {
        checkedCode = code;
        setState({ mode: modeOf(body.result), status: body.result });
        return;
      }
      if (res.status === 429 && known(before) && code === checkedCode) {
        setState(before);
        return;
      }
      const error = body.kind && body.message ? { kind: body.kind, message: body.message } : undefined;
      setState({ mode: "offline", status: null, error });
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

/**
 * Dostawca na tę chwilę. Zanim serwer odpowie, czekamy na odpowiedź, żeby nie pokazać szablonów zamiast AI.
 * Szablony (udawane AI) piszą propozycje tylko wtedy, gdy na serwerze w ogóle nie ma AI (tryb próbny).
 * Gdy AI jest, a brakuje kodu albo połączenia, nauczyciel dostaje komunikat zamiast szablonów, żeby
 * szablon nigdy nie trafił między prawdziwe propozycje.
 */
async function resolveProvider(): Promise<AIProvider> {
  if (!checked || state.mode === "offline") await refreshAiStatus();
  else if (pending) await pending;
  if (state.mode === "needs-code") throw new AIError("access", NEEDS_CODE_MESSAGE);
  if (state.mode === "offline") throw new AIError(state.error?.kind ?? "network", state.error?.message ?? OFFLINE_MESSAGE);
  return providerFor(state);
}

/**
 * Dostawca, który sam wybiera: prawdziwe AI, gdy serwer je ma i kod się zgadza; udawane, gdy serwer
 * AI nie ma; komunikat o kodzie albo połączeniu w pozostałych razach.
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
