"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Zwijana sekcja: rzadziej używane ustawienia schowane pod jednym wierszem, który mówi,
 * co jest w środku i jak jest ustawione teraz (`hint`). Na wierzchu zostaje to, co potrzebne co dzień.
 * Zbudowana na <details>, więc działa z klawiatury i czytnikiem ekranu bez dodatkowego kodu.
 */
export function Fold({
  title,
  hint,
  open,
  testId,
  id,
  children,
}: {
  title: string;
  hint?: ReactNode;
  /**
   * Rozwija sekcję, gdy staje się prawdą (np. w środku pojawił się błąd do poprawienia).
   * Nigdy jej sama nie zwija: gdy nauczyciel poprawi błąd, sekcja zostaje otwarta, aż ją zamknie.
   */
  open?: boolean;
  testId?: string;
  id?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (open && ref.current) ref.current.open = true;
  }, [open]);
  return (
    <details ref={ref} className="fold" data-testid={testId} id={id}>
      <summary>
        <span className="fold-title">{title}</span>
        {hint && <span className="fold-hint">{hint}</span>}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
