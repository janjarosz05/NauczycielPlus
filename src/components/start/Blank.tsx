import type { KeyboardEvent } from "react";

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
      <input aria-label={label} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} size={1} />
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
        rows={1}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, " "))}
        onKeyDown={submitOnEnter}
      />
    </span>
  );
}

export function PickBlank<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <span className="blank blank-pick" data-value={options.find((o) => o.value === value)?.label}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}
