"use client";

import { useState } from "react";
import { aiCodeStore, refreshAiStatus, setAiCode, useAiState } from "@/lib/ai/status";
import { useLocalStore } from "@/lib/store";

/**
 * Prawdziwe AI w Profilu: stan (działa, czeka na kod, nie ma go na serwerze) i kod dostępu.
 * Kod zapisuje się od razu i osobno, bo nie jest częścią profilu: nie trafia do kopii.
 */
export function AiAccessPanel() {
  const { mode, status, error } = useAiState();
  const [saved] = useLocalStore(aiCodeStore);
  const [draft, setDraft] = useState("");
  const [tried, setTried] = useState(false);

  const save = async (code: string) => {
    await setAiCode(code);
    setDraft("");
    setTried(code.trim() !== "");
  };

  let state: React.ReactNode;
  switch (mode) {
    case "checking":
      state = "Sprawdzam połączenie z AI…";
      break;
    case "real":
      state = (
        <>
          <strong className="text-foreground">Działa.</strong> Propozycje pisze prawdziwe AI (OpenAI, model {status?.model}).
          Kod dostępu pasuje.
        </>
      );
      break;
    case "needs-code":
      state =
        tried && saved ? (
          <>
            <strong className="text-foreground">Ten kod nie pasuje.</strong> Sprawdź, czy nie ma literówki, albo poproś
            o kod jeszcze raz.
          </>
        ) : (
          <>
            Żeby włączyć prawdziwe AI, wpisz kod dostępu, który dostajesz razem z aplikacją. Do tego czasu AI nie
            przygotuje propozycji.
          </>
        );
      break;
    case "mock":
      state = (
        <>
          AI nie jest jeszcze włączone na tej stronie, więc działa tryb próbny: zamiast propozycji AI widzisz szablony.
        </>
      );
      break;
    case "offline":
      state = error
        ? `AI chwilowo nie odpowiada. ${error.message}`
        : "Nie udało się połączyć ze stroną. Sprawdź internet; AI wróci, gdy połączenie się uda.";
      break;
  }

  return (
    <section
      id="ai"
      className="scroll-mt-4 space-y-3 rounded-lg border border-border bg-card p-4"
      aria-labelledby="ai-heading"
      data-testid="ai-access"
    >
      <h2 id="ai-heading" className="text-sm font-medium">
        Prawdziwe AI
      </h2>
      <p role="status" className="text-sm text-muted" data-testid="ai-access-state">
        {state}
      </p>

      {mode !== "mock" && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save(draft);
          }}
        >
          <label className="block flex-1 space-y-1">
            <span className="text-sm font-medium">{saved ? "Nowy kod dostępu" : "Kod dostępu"}</span>
            <input
              className="input"
              type="password"
              autoComplete="off"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={saved ? "kod jest zapisany; wpisz nowy, żeby go zmienić" : "kod otrzymany razem z aplikacją"}
            />
          </label>
          <button type="submit" className="btn-primary" disabled={!draft.trim() || mode === "checking"}>
            Zapisz i sprawdź
          </button>
          {saved && (
            <button type="button" className="btn" onClick={() => void save("")}>
              Usuń kod z tej przeglądarki
            </button>
          )}
        </form>
      )}
      {mode === "offline" && (
        <button type="button" className="btn" onClick={() => void refreshAiStatus()}>
          Sprawdź jeszcze raz
        </button>
      )}

      {mode === "mock" && status?.missing.length ? (
        <p className="text-xs text-muted" data-testid="ai-access-owner">
          Do ustawienia na serwerze (dla osoby, która prowadzi stronę): {status.missing.join(", ")}.
        </p>
      ) : null}
      <p className="text-xs text-muted">
        Kod zostaje tylko w tej przeglądarce i nie trafia do kopii zapasowej. Prośby do AI idą przez serwer tej strony do
        OpenAI: temat i kontekst, tekst lekcji (gdy go wkleisz), Twoje zadania, konspekt albo scenariusz, a z profilu
        przedmiot, poziom, styl i wskazówki.
        Imię z profilu zostaje w przeglądarce.
      </p>
    </section>
  );
}
