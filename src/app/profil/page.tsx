"use client";

import { useState } from "react";
import { BackupPanel } from "@/components/BackupPanel";
import { useProfile } from "@/lib/profile";
import { STYLE_LABELS, TASK_TYPE_LABELS, type Style, type TaskType, type TeacherProfile } from "@/lib/types";

export default function ProfilPage() {
  const [saved, save] = useProfile();
  const [form, setForm] = useState<TeacherProfile | null>(null);
  const [message, setMessage] = useState("");
  const p = form ?? saved;

  const update = (patch: Partial<TeacherProfile>) => {
    setForm({ ...p, ...patch });
    setMessage("");
  };

  const toggleType = (t: TaskType) =>
    update({ taskTypes: p.taskTypes.includes(t) ? p.taskTypes.filter((x) => x !== t) : [...p.taskTypes, t] });

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save(p);
          setForm(null);
          setMessage("Zapisano. Profil jest przechowywany tylko w tej przeglądarce.");
        }}
      >
        <h1 className="text-2xl font-semibold">Mój profil</h1>
        <p className="text-sm text-muted">
          To są Twoje ustawienia. AI bierze je pod uwagę przy każdej propozycji, ale ich nie zmienia.
        </p>

        <label className="block space-y-1">
          <span className="text-sm font-medium">Jak się do Ciebie zwracać?</span>
          <input className="input" value={p.name} onChange={(e) => update({ name: e.target.value })} placeholder="np. Pani Anna" />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Przedmiot</span>
            <input className="input" value={p.subject} onChange={(e) => update({ subject: e.target.value })} placeholder="np. biologia" />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Poziom / klasa</span>
            <input className="input" value={p.level} onChange={(e) => update({ level: e.target.value })} placeholder="np. 7 klasa SP, 2 LO rozszerzenie" />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-sm font-medium">Styl języka</span>
          <select className="input" value={p.style} onChange={(e) => update({ style: e.target.value as Style })}>
            {(Object.keys(STYLE_LABELS) as Style[]).map((s) => (
              <option key={s} value={s}>{STYLE_LABELS[s]}</option>
            ))}
          </select>
        </label>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Typy zadań, których używasz najczęściej</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
              <label key={t} className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-sm">
                <input type="checkbox" checked={p.taskTypes.includes(t)} onChange={() => toggleType(t)} />
                {TASK_TYPE_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block space-y-1">
          <span className="text-sm font-medium">Wskazówki dla AI</span>
          <textarea
            className="input min-h-24"
            value={p.notes}
            onChange={(e) => update({ notes: e.target.value })}
            placeholder="np. unikaj pytań podchwytliwych, używaj przykładów z życia uczniów"
          />
        </label>

        <div className="flex items-center gap-3">
          <button type="submit" className="btn-primary" disabled={!form}>Zapisz profil</button>
          {message && <span className="text-sm text-accent">{message}</span>}
        </div>
      </form>
      <BackupPanel />
    </div>
  );
}
