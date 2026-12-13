"use client";

import { useId } from "react";
import { THEMES, themeOf, type Theme } from "@/lib/themes";

/** Miniatura motywu: z lewej slajd tytułowy, z prawej slajd z treścią i jego ozdoba. */
export function Swatch({ theme }: { theme: Theme }) {
  const c = theme.colors;
  const titleColor = theme.deco === "band" ? c.onAccent : theme.deco === "side" ? c.accent : c.ink;
  return (
    <span className="flex aspect-[16/7] w-full overflow-hidden rounded" aria-hidden>
      <span className="flex w-[36%] flex-col justify-center gap-[10%] px-[5%]" style={{ background: c.cover }}>
        <span className="h-[14%] w-[80%] rounded-sm" style={{ background: c.onCover }} />
        <span className="h-[8%] w-[45%] rounded-sm" style={{ background: c.highlight }} />
      </span>
      <span className="relative flex-1" style={{ background: c.paper }}>
        {theme.deco === "stripe" && <span className="absolute inset-x-0 top-0 h-[7%]" style={{ background: c.accent }} />}
        {theme.deco === "band" && <span className="absolute inset-x-0 top-0 h-[38%]" style={{ background: c.accent }} />}
        {theme.deco === "side" && <span className="absolute inset-y-0 left-0 w-[6%]" style={{ background: c.accent }} />}
        <span className="absolute left-[14%] top-[17%] h-[13%] w-[48%] rounded-sm" style={{ background: titleColor }} />
        <span className="absolute left-[14%] top-[52%] h-[8%] w-[66%] rounded-sm" style={{ background: c.ink, opacity: 0.75 }} />
        <span className="absolute left-[14%] top-[70%] h-[8%] w-[52%] rounded-sm" style={{ background: c.ink, opacity: 0.75 }} />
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

/** Wybór motywu wyglądu: jedna miniatura na motyw (najpierw gotowe, potem własne), pod spodem opis wybranego. */
export function ThemePicker({ label, value, onChange, own = [], note }: Props) {
  const name = useId();
  const selected = themeOf(value, own);
  const option = (t: Theme) => (
    <label key={t.id} className="block cursor-pointer text-center text-xs" title={t.hint} data-theme-option={t.id}>
      <input
        type="radio"
        className="peer sr-only"
        name={name}
        value={t.id}
        checked={t.id === selected.id}
        onChange={() => onChange(t.id)}
      />
      <span className="block rounded-md border-2 border-transparent p-0.5 ring-border peer-checked:border-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
        <span className="block rounded border border-border">
          <Swatch theme={t} />
        </span>
      </span>
      <span className="mt-1 block truncate text-muted peer-checked:font-semibold peer-checked:text-foreground">{t.name}</span>
    </label>
  );
  return (
    <fieldset className="space-y-2" data-testid="theme-picker">
      <legend className="text-sm font-medium">{label}</legend>
      {note && <p className="text-sm text-muted">{note}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">{THEMES.map(option)}</div>
      {own.length > 0 && (
        <>
          <p className="pt-1 text-xs font-medium text-muted">Twoje motywy</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">{own.map(option)}</div>
        </>
      )}
      <p className="text-sm text-muted" aria-live="polite" data-testid="theme-hint">
        <strong className="font-medium text-foreground">{selected.name}.</strong> {selected.hint}
      </p>
    </fieldset>
  );
}
