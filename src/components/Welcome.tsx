"use client";

import { useState } from "react";
import { useProfile } from "@/lib/profile";
import { createLocalStore, useLocalStore } from "@/lib/store";

/** Czy nauczyciel już odpowiedział na powitanie albo je pominął. Tylko w tej przeglądarce, poza kopią zapasową. */
const welcomedStore = createLocalStore<boolean>("np.ui.welcomed", false, (raw) => raw === true);

export function useWelcomed() {
  return useLocalStore(welcomedStore);
}

/**
 * Pierwsze uruchomienie: trzy krótkie pytania zamiast długiego profilu. Reszta ustawień ma rozsądne
 * wartości na start i czeka w profilu. Odpowiedzi trafiają do profilu, więc nowe materiały
 * od razu mają przedmiot i klasy.
 */
export function Welcome() {
  const [profile, saveProfile] = useProfile();
  const [, setWelcomed] = useWelcomed();
  const [name, setName] = useState(profile.name);
  const [subject, setSubject] = useState(profile.subject);
  const [level, setLevel] = useState(profile.level);

  return (
    <section
      aria-labelledby="welcome-heading"
      className="max-w-3xl space-y-4 rounded-2xl border border-accent bg-card p-5 shadow-[var(--shadow)]"
      data-testid="welcome"
    >
      <div>
        <h2 id="welcome-heading" className="text-xl font-bold">
          Zanim zaczniesz: 3 krótkie pytania
        </h2>
        <p className="text-muted">AI dopasuje propozycje do Twojego przedmiotu i klas. Wszystko zmienisz potem w profilu.</p>
      </div>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          saveProfile({ ...profile, name: name.trim(), subject: subject.trim(), level: level.trim() });
          setWelcomed(true);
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
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={!subject.trim()}>
            Gotowe, zaczynamy
          </button>
          <button type="button" className="text-sm text-muted underline" onClick={() => setWelcomed(true)}>
            Pomiń, ustawię później
          </button>
        </div>
      </form>
    </section>
  );
}
