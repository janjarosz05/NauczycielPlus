"use client";

import { useCallback, useId, useRef, useState, type CSSProperties } from "react";
import { useDismiss } from "@/components/shell/useDismiss";
import { hexToHsl, hslToHex, type Hsl } from "@/lib/color";
import { useFloating } from "./useFloating";

interface Props {
  id?: string;
  /** Co to za kolor, np. „Tło”. */
  label: string;
  value: string;
  /** Gotowe kolory do wzięcia jednym kliknięciem. */
  ready: readonly string[];
  onChange: (hex: string) => void;
  "aria-describedby"?: string;
}

/** Wybór koloru aplikacji zamiast systemowego: gotowe kolory i trzy suwaki. */
export function ColorPicker({ id, label, value, ready, onChange, ...rest }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useDismiss(root, open, close);
  useFloating(button, box, open);

  return (
    <span ref={root} className="contents">
      <button
        ref={button}
        id={id}
        type="button"
        className="color-well"
        aria-label={`${label}, wybierz kolor`}
        aria-haspopup="dialog"
        aria-expanded={open}
        style={{ background: value }}
        onClick={() => setOpen((o) => !o)}
        {...rest}
      />
      {open && (
        <div ref={box} popover="manual" role="dialog" aria-label={`Kolor: ${label}`} className="menu color-panel">
          <Panel value={value} ready={ready} onChange={onChange} />
          <button type="button" className="btn w-full" onClick={() => close(true)}>
            Gotowe
          </button>
        </div>
      )}
    </span>
  );
}

function Panel({ value, ready, onChange }: Pick<Props, "value" | "ready" | "onChange">) {
  // Suwaki pamiętają swoje położenie: czerń i biel nie mają odcienia, więc z samego koloru by go zgubiły.
  const [hsl, setHsl] = useState<Hsl>(() => hexToHsl(value));
  const id = useId();
  const slide = (patch: Partial<Hsl>) => {
    const next = { ...hsl, ...patch };
    setHsl(next);
    onChange(hslToHex(next));
  };
  const at = (patch: Partial<Hsl>) => hslToHex({ ...hsl, ...patch });
  const rows: { key: keyof Hsl; name: string; max: number; track: string }[] = [
    { key: "h", name: "Odcień", max: 359, track: [0, 60, 120, 180, 240, 300, 360].map((h) => hslToHex({ h, s: 80, l: 50 })).join(", ") },
    { key: "s", name: "Nasycenie", max: 100, track: `${at({ s: 0 })}, ${at({ s: 100 })}` },
    { key: "l", name: "Jasność", max: 100, track: `#000000, ${at({ l: 50 })}, #FFFFFF` },
  ];
  return (
    <>
      <div className="color-ready" role="group" aria-label="Gotowe kolory">
        {ready.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={`Kolor ${hex}`}
            aria-pressed={hex === value}
            style={{ background: hex }}
            onClick={() => {
              setHsl(hexToHsl(hex));
              onChange(hex);
            }}
          />
        ))}
      </div>
      {rows.map((r) => (
        <div key={r.key}>
          <label htmlFor={`${id}-${r.key}`} className="block text-sm font-semibold">
            {r.name}
          </label>
          <input
            id={`${id}-${r.key}`}
            type="range"
            className="color-slide"
            min={0}
            max={r.max}
            value={hsl[r.key]}
            style={{ "--track": `linear-gradient(to right, ${r.track})` } as CSSProperties}
            onChange={(e) => slide({ [r.key]: Number(e.target.value) })}
          />
        </div>
      ))}
    </>
  );
}
