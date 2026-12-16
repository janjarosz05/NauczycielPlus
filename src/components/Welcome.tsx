"use client";

import { useState } from "react";
import { getAiState, setAiCode, useAiState } from "@/lib/ai/status";
import { useProfile } from "@/lib/profile";
import { createLocalStore, useLocalStore } from "@/lib/store";

/** Czy nauczyciel już odpowiedział na powitanie albo je pominął. Tylko w tej przeglądarce, poza kopią zapasową. */
const welcomedStore = createLocalStore<boolean>("np.ui.welcomed", false, (raw) => raw === true);

export function useWelcomed() {
  return useLocalStore(welcomedStore);
}

/**
 * Pierwsze uruchomienie: kilka krótkich pytań zamiast długiego profilu. Reszta ustawień ma rozsądne
 * wartości na start i czeka w profilu. Odpowiedzi trafiają do profilu, więc nowe materiały
 * od razu mają przedmiot i klasy.
 *
 * Gdy strona ma prawdziwe AI, a ta przeglądarka nie ma jeszcze kodu dostępu, powitanie pyta też o kod.
 * Bez niego AI nie przygotuje propozycji, a pierwsze wrażenie nie może być „nic się nie dzieje”.
 */
export function Welcome() {
  const [profile, saveProfile] = useProfile();
  const [, setWelcomed] = useWelcomed();
  const { mode } = useAiState();
  const [name, setName] = useState(profile.name);
  const [subject, setSubject] = useState(profile.subject);
  const [level, setLevel] = useState(profile.level);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [busy, setBusy] = useState(false);
  /** Pole na kod zostaje, gdy raz się pokazało (także w trakcie sprawdzania kodu). */
  const [askCode, setAskCode] = useState(false);
  if (mode === "needs-code" && !askCode) setAskCode(true);

  /**
   * Profil zapisujemy dopiero po udanym sprawdzeniu kodu: zapisany przedmiot zamyka powitanie,
   * a przy złym kodzie nauczyciel ma zostać przy polu i je poprawić.
   */
  async function submit() {
    if (askCode && code.trim()) {
      setBusy(true);
      setCodeError("");
      await setAiCode(code);
      setBusy(false);
      const after = getAiState();
      if (after.mode !== "real") {
        setCodeError(
          after.mode === "offline"
            ? after.error
              ? `Nie udało się sprawdzić kodu. ${after.error.message}`
              : "Nie udało się sprawdzić kodu, bo nie ma połączenia ze stroną. Spróbuj jeszcze raz za chwilę."
            : "Ten kod nie pasuje. Sprawdź, czy nie ma literówki, albo wyczyść pole i wpisz kod później w Profilu.",
        );
        return;
      }
    }
    saveProfile({ ...profile, name: name.trim(), subject: subject.trim(), level: level.trim() });
    setWelcomed(true);
  }

  return (
    <section
      aria-labelledby="welcome-heading"
      className="max-w-3xl space-y-4 rounded-2xl border border-accent bg-card p-5 shadow-[var(--shadow)]"
      data-testid="welcome"
    >
      <div>
        <h2 id="welcome-heading" className="text-xl font-bold">
          Zanim zaczniesz: {askCode ? 4 : 3} krótkie pytania
        </h2>
        <p className="text-muted">AI dopasuje propozycje do Twojego przedmiotu i klas. Wszystko zmienisz potem w profilu.</p>
      </div>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Jak się do Ciebie zwracać?</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Pani Anna" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Czego uczysz?</span>
            <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="np. matematyka" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Których klas?</span>
            <input className="input" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="np. klasy 4–6" />
          </label>
        </div>
        {askCode && (
          <label className="block max-w-sm space-y-1">
            <span className="text-sm font-medium">Kod dostępu do AI</span>
            <input
              className="input"
              type="password"
              autoComplete="off"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeError("");
              }}
              placeholder="z kartki z instrukcją"
              aria-describedby="welcome-code-help"
            />
            <span id="welcome-code-help" className="block text-xs text-muted">
              Bez kodu AI nie przygotuje propozycji. Kod zostaje tylko w tej przeglądarce.
            </span>
          </label>
        )}
        {codeError && (
          <p role="alert" className="text-sm text-red-600" data-testid="welcome-code-error">
            {codeError}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={!subject.trim() || busy}>
            {busy ? "Sprawdzam kod…" : "Gotowe, zaczynamy"}
          </button>
          <button type="button" className="text-sm text-muted underline" onClick={() => setWelcomed(true)}>
            Pomiń, ustawię później
          </button>
        </div>
      </form>
    </section>
  );
}
