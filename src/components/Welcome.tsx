"use client";

import { useState } from "react";
import { Blank, WrappingBlank } from "@/components/start/Blank";
import { getAiState, setAiCode, useAiState } from "@/lib/ai/status";
import { useProfile } from "@/lib/profile";
import { createLocalStore, useLocalStore } from "@/lib/store";

/** Czy nauczyciel już odpowiedział na powitanie albo je pominął. Tylko w tej przeglądarce, poza kopią zapasową. */
const welcomedStore = createLocalStore<boolean>("np.ui.welcomed", false, (raw) => raw === true);

export function useWelcomed() {
  return useLocalStore(welcomedStore);
}

/**
 * Pierwsze uruchomienie: kilka krótkich pytań w formie zdań do uzupełnienia zamiast długiego profilu. Reszta ustawień ma rozsądne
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
    <section aria-labelledby="welcome-heading" data-testid="welcome">
      <h2 id="welcome-heading" className="text-lg font-semibold text-muted">
        Witaj w PoGodzinach. {askCode ? "Cztery" : "Trzy"} krótkie pytania na start.
      </h2>
      <form
        className="mt-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="sentence">
          <div>
            Zwracaj się do mnie: <Blank label="Jak się do Ciebie zwracać?" value={name} onChange={setName} placeholder="np. Pani Anna" />
          </div>
          <div>
            Uczę: <WrappingBlank label="Czego uczysz?" value={subject} onChange={setSubject} placeholder="np. historia" />
          </div>
          <div>
            Klasy: <Blank label="Których klas?" value={level} onChange={setLevel} placeholder="np. 2 LO" />
          </div>
        </div>
        {askCode && (
          <div className="mt-6 max-w-sm space-y-1">
            <label htmlFor="welcome-code" className="block font-semibold">
              Kod dostępu do AI
            </label>
            <input
              id="welcome-code"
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
            <p id="welcome-code-help" className="text-sm text-muted">
              Bez kodu AI nie przygotuje propozycji. Kod zostaje tylko w tej przeglądarce.
            </p>
          </div>
        )}
        {codeError && (
          <p role="alert" className="mt-3 max-w-[60ch] font-semibold text-danger" data-testid="welcome-code-error">
            {codeError}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="submit" className="btn-go min-h-14 px-8 text-lg" disabled={!subject.trim() || busy}>
            {busy ? "Sprawdzam kod…" : "Gotowe, zaczynamy"}
          </button>
          <button type="button" className="btn-desk min-h-14" onClick={() => setWelcomed(true)}>
            Pomiń, ustawię później
          </button>
          <p className="text-muted">{subject.trim() ? "Wszystko zmienisz potem w profilu." : "Wpisz, czego uczysz, żeby zapisać."}</p>
        </div>
      </form>
    </section>
  );
}
