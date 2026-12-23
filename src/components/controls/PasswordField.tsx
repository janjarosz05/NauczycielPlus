"use client";

import { useState, type ComponentProps } from "react";

/** Kod przepisywany z kartki: domyślnie zakryty, a przycisk obok pokazuje, co się wpisało. */
export function PasswordField(props: Omit<ComponentProps<"input">, "type" | "className">) {
  const [shown, setShown] = useState(false);
  return (
    <span className="input field-with-button">
      <input {...props} type={shown ? "text" : "password"} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" aria-pressed={shown} aria-label="Pokaż wpisane znaki" onClick={() => setShown((s) => !s)}>
        {shown ? "Ukryj" : "Pokaż"}
      </button>
    </span>
  );
}
