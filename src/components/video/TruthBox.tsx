"use client";

import { plural } from "@/lib/pl";
import { countChecks, type Check } from "@/lib/animation/truth";

/**
 * Wynik strażnika prawdy przy scenie: najpierw problemy, potem to, co nauczyciel musi sprawdzić sam,
 * a na końcu (zwinięte) to, co logika sprawdziła i się zgadza.
 */
export function TruthBox({ checks }: { checks: Check[] }) {
  if (!checks.length) return null;
  const n = countChecks(checks);
  const problems = checks.filter((c) => c.status === "problem");
  const todo = checks.filter((c) => c.status === "unverified");
  const done = checks.filter((c) => c.status === "ok");
  const parts = [
    n.problem > 0 && `${n.problem} ${plural(n.problem, "problem", "problemy", "problemów")}`,
    n.unverified > 0 && `do sprawdzenia przez Ciebie: ${n.unverified}`,
    n.ok > 0 && `sprawdzone: ${n.ok}`,
  ].filter(Boolean);

  return (
    <div
      className={`space-y-1.5 rounded-md border p-2 ${n.problem > 0 ? "border-red-300" : "border-border"}`}
      data-testid="truth-box"
    >
      <p className="font-medium">
        Strażnik prawdy <span className="font-normal text-muted">· {parts.join(" · ")}</span>
      </p>
      {problems.map((c, i) => (
        <p key={`p${i}`} className="text-red-600">
          ✗ {c.message}
        </p>
      ))}
      {todo.map((c, i) => (
        <p key={`u${i}`} className="text-amber-700">
          ? {c.message}
        </p>
      ))}
      {done.length > 0 && (
        <details className="text-muted">
          <summary className="cursor-pointer">Co strażnik sprawdził ({done.length})</summary>
          <ul className="mt-1 space-y-1">
            {done.map((c, i) => (
              <li key={i} className="text-accent">
                ✓ {c.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
