import type { KeyboardEvent } from "react";
import { Select, type Option } from "@/components/controls/Select";

/**
 * Puste miejsce w zdaniu: prawdziwa kontrolka z etykietą dla czytnika, która wygląda jak słowo
 * z żółtą kreską. Szerokość bierze z niewidocznej kopii tekstu (data-value, start.css),
 * więc działa też w przeglądarkach bez `field-sizing`.
 */
interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

/** Jeden wiersz; za długi tekst kończy się wielokropkiem i nie rozpycha zdania. */
export function Blank({ label, value, onChange, placeholder }: Props) {
  return (
    <span className="blank blank-line" data-value={value || placeholder}>
      <input aria-label={label} value={value} placeholder={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} size={1} />
    </span>
  );
}

/** Dłuższy tekst (temat): zawija się, a Enter wysyła formularz zamiast dodawać nowy wiersz. */
export function WrappingBlank({ label, value, onChange, placeholder }: Props) {
  const submitOnEnter = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  };
  return (
    <span className="blank blank-wrap" data-value={value || placeholder}>
      <textarea
        aria-label={label}
        autoComplete="off"
        rows={1}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, " "))}
        onKeyDown={submitOnEnter}
      />
    </span>
  );
}

/** Słowo do wyboru z listy. */
export function PickBlank<T extends string>(props: { label: string; value: T; options: readonly Option<T>[]; onChange: (value: T) => void }) {
  return <Select {...props} className="blank blank-pick" />;
}
