import { ProfilePart } from "@/components/profile/ProfilePart";
import { STYLE_LABELS, type Style, type TeacherProfile } from "@/lib/types";

export function AboutPart({ p, update }: { p: TeacherProfile; update: (patch: Partial<TeacherProfile>) => void }) {
  return (
    <ProfilePart id="ty" title="Kim jesteś" lead="AI bierze to pod uwagę przy każdej propozycji.">
      <label className="profile-field">
        <span>Jak się do Ciebie zwracać?</span>
        <input className="input" value={p.name} onChange={(e) => update({ name: e.target.value })} placeholder="np. Pani Anna" />
      </label>
      <div className="profile-pair">
        <label className="profile-field">
          <span>Przedmiot</span>
          <input className="input" value={p.subject} onChange={(e) => update({ subject: e.target.value })} placeholder="np. historia" />
        </label>
        <label className="profile-field">
          <span>Poziom / klasa</span>
          <input className="input" value={p.level} onChange={(e) => update({ level: e.target.value })} placeholder="np. 2 LO rozszerzenie" />
        </label>
      </div>
      <label className="profile-field">
        <span>Styl języka</span>
        <select className="input" value={p.style} onChange={(e) => update({ style: e.target.value as Style })}>
          {(Object.keys(STYLE_LABELS) as Style[]).map((s) => (
            <option key={s} value={s}>
              {STYLE_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
      <label className="profile-field">
        <span>Wskazówki dla AI</span>
        <textarea
          className="input min-h-24"
          value={p.notes}
          onChange={(e) => update({ notes: e.target.value })}
          placeholder="np. unikaj pytań podchwytliwych, dawaj przykłady z życia uczniów"
        />
      </label>
    </ProfilePart>
  );
}
