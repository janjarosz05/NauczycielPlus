import { Select } from "@/components/controls/Select";
import { ProfilePart } from "@/components/profile/ProfilePart";
import { STYLE_LABELS, type Style, type TeacherProfile } from "@/lib/types";

const STYLES = (Object.keys(STYLE_LABELS) as Style[]).map((value) => ({ value, label: STYLE_LABELS[value] }));

export function AboutPart({ p, update }: { p: TeacherProfile; update: (patch: Partial<TeacherProfile>) => void }) {
  return (
    <ProfilePart id="ty" title="Kim jesteś" lead="AI bierze to pod uwagę przy każdej propozycji.">
      <label className="profile-field">
        <span>Jak się do Ciebie zwracać?</span>
        <input autoComplete="off" className="input" value={p.name} onChange={(e) => update({ name: e.target.value })} placeholder="np. Pani Anna" />
      </label>
      <div className="profile-pair">
        <label className="profile-field">
          <span>Przedmiot</span>
          <input autoComplete="off" className="input" value={p.subject} onChange={(e) => update({ subject: e.target.value })} placeholder="np. historia" />
        </label>
        <label className="profile-field">
          <span>Poziom / klasa</span>
          <input autoComplete="off" className="input" value={p.level} onChange={(e) => update({ level: e.target.value })} placeholder="np. 2 LO rozszerzenie" />
        </label>
      </div>
      <div className="profile-field">
        <label htmlFor="profile-style">Styl języka</label>
        <Select id="profile-style" value={p.style} options={STYLES} onChange={(style) => update({ style })} />
      </div>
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
