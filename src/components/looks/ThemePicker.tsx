"use client";

import { useId, useState } from "react";
import { CSS_FONT, THEMES, themeOf, type Theme } from "@/lib/themes";

/** Miniatura motywu: z lewej slajd tytułowy, z prawej slajd z treścią, jego ozdoba i krój pisma. */
export function Swatch({ theme }: { theme: Theme }) {
  const c = theme.colors;
  const titleColor = theme.deco === "band" ? c.onAccent : theme.deco === "side" ? c.accent : c.ink;
  return (
    <span className="swatch" aria-hidden>
      <span className="flex w-[34%] flex-col justify-center gap-[10%] px-[5%]" style={{ background: c.cover }}>
        <span className="h-[11%] w-full rounded-sm" style={{ background: c.onCover }} />
        <span className="h-[6%] w-[55%] rounded-sm" style={{ background: c.highlight }} />
      </span>
      <span className="relative flex-1" style={{ background: c.paper }}>
        {theme.deco === "stripe" && <span className="absolute inset-x-0 top-0 h-[8%]" style={{ background: c.accent }} />}
        {theme.deco === "band" && <span className="absolute inset-x-0 top-0 h-[44%]" style={{ background: c.accent }} />}
        {theme.deco === "side" && <span className="absolute inset-y-0 left-0 w-[7%]" style={{ background: c.accent }} />}
        <span className="swatch-letters" style={{ color: titleColor, fontFamily: CSS_FONT[theme.font] }}>
          Aa
        </span>
        <span className="absolute left-[16%] top-[58%] h-[8%] w-[68%] rounded-sm" style={{ background: c.ink }} />
        <span className="absolute left-[16%] top-[76%] h-[8%] w-[46%] rounded-sm" style={{ background: c.ink }} />
      </span>
    </span>
  );
}

interface Props {
  /** Podpis grupy, np. „Motyw tej prezentacji”. */
  label: string;
  value: string;
  onChange: (id: string) => void;
  /** Własne motywy nauczyciela, pokazane za gotowymi. */
  own?: readonly Theme[];
  /** Dopisek pod podpisem. */
  note?: string;
}

/** Wybór motywu wyglądu: miniatura i nazwa na motyw, a pod spodem opis wskazywanego albo wybranego. */
export function ThemePicker({ label, value, onChange, own = [], note }: Props) {
  const name = useId();
  const selected = themeOf(value, own);
  const [pointed, setPointed] = useState<Theme | null>(null);
  const described = pointed ?? selected;
  const option = (t: Theme) => (
    <label
      key={t.id}
      className="pick"
      title={t.hint}
      data-theme-option={t.id}
      onPointerEnter={() => setPointed(t)}
      onPointerLeave={() => setPointed(null)}
    >
      <input
        type="radio"
        className="sr-only"
        name={name}
        value={t.id}
        checked={t.id === selected.id}
        onChange={() => onChange(t.id)}
      />
      <span className="pick-face">
        <Swatch theme={t} />
      </span>
      <span className="pick-name">{t.name}</span>
    </label>
  );
  return (
    <fieldset className="looks" data-testid="theme-picker">
      <legend>{label}</legend>
      {note && <p className="looks-note">{note}</p>}
      <div className="theme-grid">{THEMES.map(option)}</div>
      {own.length > 0 && (
        <>
          <p className="looks-sub">Twoje motywy</p>
          <div className="theme-grid">{own.map(option)}</div>
        </>
      )}
      <p className="looks-hint" aria-live="polite" data-testid="theme-hint">
        <strong>{described.name}.</strong> {described.hint}
      </p>
    </fieldset>
  );
}
