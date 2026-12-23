"use client";

import { useState } from "react";
import { AiAccessPanel } from "@/components/AiAccessPanel";
import { BackupPanel } from "@/components/BackupPanel";
import { AboutPart } from "@/components/profile/AboutPart";
import { GradingPart } from "@/components/profile/GradingPart";
import { LooksPart } from "@/components/profile/LooksPart";
import { ProfileIndex } from "@/components/profile/ProfileIndex";
import { VideosPart } from "@/components/profile/VideosPart";
import { scaleProblems } from "@/lib/exams/grades";
import { useProfile } from "@/lib/profile";
import { DEFAULT_THEME_ID, type OwnTheme } from "@/lib/themes";
import type { TeacherProfile } from "@/lib/types";

/** Jeden ekran ustawień: po lewej spis na blacie, po prawej kartka z częściami ułożonymi według pytań nauczyciela. */
export default function ProfilPage() {
  const [saved, save] = useProfile();
  /** Niezapisany szkic: tylko wtedy, gdy skala ocen ma błąd. Poza tym każda zmiana zapisuje się od razu. */
  const [form, setForm] = useState<TeacherProfile | null>(null);
  const p = form ?? saved;

  const update = (patch: Partial<TeacherProfile>) => {
    const next = { ...p, ...patch };
    if (scaleProblems(next.gradeScale).length > 0) {
      setForm(next);
      return;
    }
    save(next);
    setForm(null);
  };

  /**
   * Własne motywy zapisują się od razu, nawet gdy reszta profilu czeka na poprawkę skali ocen,
   * bo materiały mogą już ich używać. Szkic reszty profilu zostaje szkicem.
   */
  const storeOwnThemes = (ownThemes: OwnTheme[], removed?: string) => {
    const apply = (x: TeacherProfile): TeacherProfile => ({
      ...x,
      ownThemes,
      theme: removed && x.theme === removed ? DEFAULT_THEME_ID : x.theme,
    });
    save(apply(saved));
    if (form) setForm(apply(form));
  };

  return (
    <div className="profile">
      <div className="profile-side">
        <h1 className="profile-title">Mój profil</h1>
        <ProfileIndex />
        <p className="profile-saved" role="status" data-testid="profile-saved">
          {form ? (
            "Zmiany czekają na poprawkę skali ocen. Zapiszą się, gdy skala będzie poprawna."
          ) : (
            <>
              <span aria-hidden>✓ </span>Zmiany zapisują się same, tylko w tej przeglądarce.
            </>
          )}
        </p>
      </div>

      <div className="panel profile-sheet">
        <AboutPart p={p} update={update} />
        <LooksPart p={p} update={update} onStoreThemes={storeOwnThemes} />
        <GradingPart p={p} update={update} />
        <AiAccessPanel />
        <BackupPanel />
        <VideosPart />
      </div>
    </div>
  );
}
