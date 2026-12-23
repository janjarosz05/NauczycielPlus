"use client";

import { useEffect, useRef, useState } from "react";
import { PasswordField } from "@/components/controls/PasswordField";
import { ProfilePart } from "@/components/profile/ProfilePart";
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

  // Żółty pasek „czeka na kod” prowadzi tu kotwicą #ai: część ma wjechać w widok, a kursor stanąć w polu kodu.
  const field = useRef<HTMLInputElement>(null);
  const waiting = mode === "needs-code";
  useEffect(() => {
    if (!waiting) return;
    const show = () => {
      field.current?.focus({ preventScroll: true });
      document.getElementById("ai")?.scrollIntoView();
    };
    if (window.location.hash === "#ai") show();
    // Ten sam link kliknięty już na profilu nie zgłasza „hashchange”, więc słuchamy samego kliknięcia.
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest('a[href="/profil#ai"]')) setTimeout(show, 50);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [waiting]);

  let mark = "…";
  let tone = "text-muted";
  let state: React.ReactNode;
  switch (mode) {
    case "checking":
      state = "Sprawdzam połączenie z AI…";
      break;
    case "real":
      [mark, tone] = ["✓", "text-ok"];
      state = (
        <>
          <strong>Działa.</strong> Propozycje pisze prawdziwe AI. Kod dostępu pasuje.
        </>
      );
      break;
    case "needs-code":
      if (tried && saved) {
        [mark, tone] = ["✗", "text-danger"];
        state = (
          <>
            <strong>Ten kod nie pasuje.</strong> Sprawdź, czy nie ma literówki, albo poproś o kod jeszcze raz.
          </>
        );
      } else {
        [mark, tone] = ["!", "text-warn"];
        state = (
          <>
            <strong>Czeka na kod.</strong> Wpisz kod dostępu, który dostajesz razem z aplikacją. Bez niego AI nie przygotuje
            propozycji.
          </>
        );
      }
      break;
    case "mock":
      [mark, tone] = ["!", "text-warn"];
      state = "AI nie jest jeszcze włączone na tej stronie, więc działa tryb próbny: zamiast propozycji AI widzisz szablony.";
      break;
    case "offline":
      [mark, tone] = ["✗", "text-danger"];
      state = error
        ? `AI chwilowo nie odpowiada. ${error.message}`
        : "Nie udało się połączyć ze stroną. Sprawdź internet; AI wróci, gdy połączenie się uda.";
      break;
  }

  return (
    <ProfilePart id="ai" title="AI" testId="ai-access">
      <div className="ai-state">
        <span className={`ai-mark ${tone}`} aria-hidden>
          {mark}
        </span>
        <p role="status" data-testid="ai-access-state">
          {state}
        </p>
      </div>

      {mode !== "mock" && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save(draft);
          }}
        >
          <div className="profile-field min-w-64 flex-1">
            <label htmlFor="ai-code">{saved ? "Nowy kod dostępu" : "Kod dostępu"}</label>
            <PasswordField
              ref={field}
              id="ai-code"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={saved ? "wpisz nowy, żeby zmienić" : ""}
            />
          </div>
          <button type="submit" className={waiting ? "btn-go" : "btn-primary"} disabled={!draft.trim() || mode === "checking"}>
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
        <p className="profile-lead" data-testid="ai-access-owner">
          Do ustawienia na serwerze (dla osoby, która prowadzi stronę): {status.missing.join(", ")}.
        </p>
      ) : null}
      <p className="profile-lead">Kod i Twoje imię zostają w tej przeglądarce. Kod nie trafia do kopii zapasowej.</p>
      <details className="profile-more">
        <summary>Co jest wysyłane do AI</summary>
        <p className="profile-lead">
          Prośby idą przez serwer tej strony do OpenAI: temat i kontekst, tekst lekcji (gdy go wkleisz), Twoje zadania,
          konspekt albo scenariusz, a z profilu przedmiot, poziom, styl i wskazówki.
        </p>
      </details>
    </ProfilePart>
  );
}
